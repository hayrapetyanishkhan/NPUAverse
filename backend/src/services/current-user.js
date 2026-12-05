import { box } from '../db/box.js'
import { sessionTokenHash } from './session-token.js'

export async function currentUser(request) {
  const hash = sessionTokenHash(request)
  if (!hash) return null
  const result = await box.run('auth/current-user', [hash])
  return result.rows[0] || null
}
