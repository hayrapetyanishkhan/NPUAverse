import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

import { httpError } from '../http/json.js'

const root = fileURLToPath(new URL('../../uploads/', import.meta.url))
const areas = new Set(['avatars', 'posts', 'resources', 'chats'])

function objectPaths(area, name) {
  if (!areas.has(area) || !/^[a-f0-9-]{36}(?:\.(?:jpg|png|gif|webp))?$/.test(name)) {
    throw httpError('File not found.', 404)
  }
  return { directory: join(root, area), path: `${area}/${name}` }
}

function storage() {
  const provider = process.env.UPLOAD_STORAGE || 'local'
  if (provider === 'local' && process.env.RENDER !== 'true') return null
  if (provider !== 'supabase') throw httpError('Upload storage is not configured.', 503)

  const { SUPABASE_URL, SUPABASE_STORAGE_SECRET, SUPABASE_UPLOAD_BUCKET } = process.env
  if (
    !/^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(SUPABASE_URL || '') ||
    !/^[a-z0-9][a-z0-9_-]{0,62}$/.test(SUPABASE_UPLOAD_BUCKET || '') ||
    !SUPABASE_STORAGE_SECRET
  )
    throw httpError('Supabase Storage is not configured.', 503)

  const headers = { apikey: SUPABASE_STORAGE_SECRET }
  if (SUPABASE_STORAGE_SECRET.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${SUPABASE_STORAGE_SECRET}`
  }
  return {
    base: new URL('/storage/v1/object/', SUPABASE_URL).href,
    bucket: SUPABASE_UPLOAD_BUCKET,
    headers,
  }
}

export function validateUploadStorage() {
  storage()
}

async function storageRequest(config, path, method, body, headers) {
  try {
    return await fetch(config.base + path, {
      method,
      body,
      headers: { ...config.headers, ...headers },
      redirect: 'error',
      signal: AbortSignal.timeout(25_000),
    })
  } catch {
    throw httpError('File storage is temporarily unavailable.', 503)
  }
}

export async function saveUpload(area, name, data) {
  const { directory, path } = objectPaths(area, name)
  const config = storage()
  if (!config) {
    await mkdir(directory, { recursive: true })
    await writeFile(join(directory, name), data, { flag: 'wx' })
    return
  }

  const response = await storageRequest(config, `${config.bucket}/${path}`, 'POST', data, {
    'Content-Type': 'application/octet-stream',
    'x-upsert': 'false',
  })
  await response.body?.cancel()
  if (!response.ok) throw httpError('Could not store the file.', 503)
}

export async function readUpload(area, name) {
  const { directory, path } = objectPaths(area, name)
  const config = storage()
  if (!config) return readFile(join(directory, name))

  const response = await storageRequest(config, `authenticated/${config.bucket}/${path}`, 'GET')
  if (!response.ok) {
    const details = await response.json().catch(() => null)
    if (response.status === 404 || String(details?.statusCode) === '404') {
      throw httpError('File not found.', 404)
    }
    throw httpError('Could not load the file.', 503)
  }
  try {
    return Buffer.from(await response.arrayBuffer())
  } catch {
    throw httpError('Could not load the file.', 503)
  }
}

export async function removeUpload(area, name) {
  const { directory, path } = objectPaths(area, name)
  const config = storage()
  if (!config) return unlink(join(directory, name))

  const response = await storageRequest(
    config,
    config.bucket,
    'DELETE',
    JSON.stringify({ prefixes: [path] }),
    { 'Content-Type': 'application/json' },
  )
  await response.body?.cancel()
  if (!response.ok && response.status !== 404) throw httpError('Could not remove the file.', 503)
}
