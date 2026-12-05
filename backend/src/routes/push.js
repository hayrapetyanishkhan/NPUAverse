import { box } from '../db/box.js'
import { httpError, readJson, sendJson } from '../http/json.js'
import { currentUser } from '../services/current-user.js'
import { pushPublicKey, validPushEndpoint, validPushKeys } from '../services/web-push.js'

export async function push(request, response, path) {
  const user = await currentUser(request)
  if (!user) throw httpError('Sign in to continue.', 401)

  if (path === '/api/push/config') {
    return sendJson(response, 200, { publicKey: pushPublicKey() })
  }
  const { endpoint, keys, timeZone } = await readJson(request)
  if (!validPushEndpoint(endpoint)) throw httpError('Invalid browser push endpoint.')
  if (request.method === 'DELETE') {
    await box.run('push/delete-subscription', [endpoint, user.user_id])
  } else {
    if (!pushPublicKey()) throw httpError('Browser push is not configured on the server.', 503)
    if (!validPushKeys(keys)) throw httpError('Invalid subscription keys.')
    let zone = 'UTC'
    if (typeof timeZone === 'string' && timeZone.length < 100) {
      try {
        zone = new Intl.DateTimeFormat('en', { timeZone }).resolvedOptions().timeZone
      } catch {
        // Use UTC when a browser sends an invalid time zone.
      }
    }
    await box.run('push/upsert-subscription', [
      endpoint,
      user.user_id,
      keys.p256dh,
      keys.auth,
      zone,
    ])
  }
  return sendJson(response, 200, { ok: true })
}
