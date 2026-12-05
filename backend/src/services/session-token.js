import { createHash } from 'node:crypto'

const cookieName = 'npuaverse_session'

export function digest(value) {
  return createHash('sha256').update(value).digest('hex')
}

export function sessionTokenHash(request) {
  const token = request.headers.cookie?.match(/(?:^|;\s*)npuaverse_session=([^;]+)/)?.[1]
  return token ? digest(token) : null
}

export function sessionCookie(token = '', maxAge = 0) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  return `${cookieName}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`
}
