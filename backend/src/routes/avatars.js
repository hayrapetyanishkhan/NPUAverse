import { httpError as fail, sendJson as reply } from '../http/json.js'
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { box } from '../db/box.js'
import { currentUser } from '../services/current-user.js'

const avatarDirectory = fileURLToPath(new URL('../../uploads/avatars/', import.meta.url))
const maxAvatarBytes = 5 * 1024 * 1024
const avatarTypes = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
}
const mimeTypes = Object.fromEntries(
  Object.entries(avatarTypes).map(([mimeType, extension]) => [extension, mimeType]),
)

function validImage(data, mimeType) {
  if (mimeType === 'image/png')
    return data.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))
  if (mimeType === 'image/jpeg') return data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff
  if (mimeType === 'image/gif') return ['GIF87a', 'GIF89a'].includes(data.toString('ascii', 0, 6))
  if (mimeType === 'image/webp')
    return data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP'
  return false
}

async function readAvatar(request) {
  const chunks = []
  let bytes = 0

  for await (const chunk of request) {
    bytes += chunk.length
    if (bytes > 7 * 1024 * 1024) throw fail('Profile picture must be under 5 MB.', 413)
    chunks.push(chunk)
  }

  let input
  try {
    input = JSON.parse(Buffer.concat(chunks).toString())
  } catch {
    throw fail('Invalid image upload.')
  }

  const match =
    typeof input?.dataUrl === 'string' &&
    /^data:(image\/(?:jpeg|png|gif|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(input.dataUrl)
  if (!match) throw fail('Choose a JPG, PNG, GIF, or WebP image.')

  const data = Buffer.from(match[2], 'base64')
  if (!data.length || data.length > maxAvatarBytes || !validImage(data, match[1]))
    throw fail('Choose a valid image under 5 MB.')

  return { data, extension: avatarTypes[match[1]] }
}

export async function avatars(request, response, path) {
  const user = await currentUser(request)
  if (!user) return reply(response, 401, { error: 'Sign in to continue.' })

  if (request.method === 'PUT' && path === '/api/me/avatar') {
    const { data, extension } = await readAvatar(request)
    const name = `${randomUUID()}.${extension}`
    const avatarUrl = `/api/avatars/${name}`
    await mkdir(avatarDirectory, { recursive: true })
    await writeFile(join(avatarDirectory, name), data, { flag: 'wx' })

    try {
      await box.run('avatars/update-own-avatar', [user.user_id, avatarUrl])
    } catch (error) {
      await unlink(join(avatarDirectory, name)).catch(() => {})
      throw error
    }

    const previous = /^\/api\/avatars\/([a-f0-9-]{36}\.(?:jpg|png|gif|webp))$/.exec(
      user.avatar_url || '',
    )
    if (previous) await unlink(join(avatarDirectory, previous[1])).catch(() => {})
    return reply(response, 200, { avatarUrl })
  }

  const image = /^\/api\/avatars\/([a-f0-9-]{36}\.(jpg|png|gif|webp))$/.exec(path)
  if (request.method === 'GET' && image) {
    try {
      const data = await readFile(join(avatarDirectory, image[1]))
      response.writeHead(200, {
        'Content-Type': mimeTypes[image[2]],
        'Content-Length': data.length,
        'Cache-Control': 'private, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
      })
      return response.end(data)
    } catch {
      return reply(response, 404, { error: 'Profile picture not found.' })
    }
  }
}
