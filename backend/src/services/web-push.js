import * as webPush from 'web-push'

import { pool } from '../db/pool.js'

function vapidDetails() {
  const {
    VAPID_PUBLIC_KEY: publicKey,
    VAPID_PRIVATE_KEY: privateKey,
    VAPID_SUBJECT: subject,
  } = process.env
  return publicKey && privateKey && subject ? { publicKey, privateKey, subject } : null
}

export function pushPublicKey() {
  return vapidDetails()?.publicKey ?? null
}

const pushHosts = new Set([
  'fcm.googleapis.com',
  'updates.push.services.mozilla.com',
  'web.push.apple.com',
])

export function validPushEndpoint(endpoint) {
  if (typeof endpoint !== 'string' || endpoint.length > 2048) return false
  try {
    const url = new URL(endpoint)
    return (
      url.protocol === 'https:' &&
      !url.port &&
      !url.username &&
      !url.password &&
      !url.hash &&
      (pushHosts.has(url.hostname) || /^[a-z0-9-]+\.notify\.windows\.com$/.test(url.hostname))
    )
  } catch {
    return false
  }
}

export function validPushKeys(keys) {
  const encoded = /^[A-Za-z0-9_-]+$/
  return (
    typeof keys?.p256dh === 'string' &&
    keys.p256dh.length === 87 &&
    encoded.test(keys.p256dh) &&
    Buffer.from(keys.p256dh, 'base64url')[0] === 4 &&
    typeof keys?.auth === 'string' &&
    keys.auth.length === 22 &&
    encoded.test(keys.auth)
  )
}

function inQuietHours(prefs, zone) {
  if (prefs.quietHours !== true) return false
  const valid = /^(?:[01]\d|2[0-3]):[0-5]\d$/
  const { quietHoursStart: start, quietHoursEnd: end } = prefs
  if (!valid.test(start) || !valid.test(end)) return false
  let clock
  try {
    clock = new Intl.DateTimeFormat('en-GB', {
      timeZone: zone || 'UTC',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
  } catch {
    return false
  }
  const now = clock.format(new Date())
  return start < end ? now >= start && now < end : now >= start || now < end
}

async function deliverBatch(vapidDetails) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const { rows } = await client.query(`
      SELECT n.*, COALESCE(
          CASE WHEN n.notification_type LIKE 'admin_%' THEN s.admin_notification_settings
               ELSE s.notification_settings END, '{}'::jsonb) AS prefs,
          EXISTS (SELECT 1 FROM chat_participants cp WHERE cp.chat_id = n.related_chat_id
                  AND cp.user_id = n.recipient_user_id AND cp.is_muted) AS muted
      FROM notifications n
      JOIN users u ON u.user_id = n.recipient_user_id AND u.is_active AND email_access_allowed(u.is_verified)
      LEFT JOIN user_settings s ON s.user_id = u.user_id
      WHERE n.push_pending AND (n.push_retry_at_utc IS NULL OR n.push_retry_at_utc <= CURRENT_TIMESTAMP)
      ORDER BY n.notification_id LIMIT 10 FOR UPDATE OF n SKIP LOCKED`)
    for (const row of rows) {
      let failed = false
      if (
        !row.muted &&
        !row.is_read &&
        row.prefs.pushNotifications === true &&
        row.created_at_utc.getTime() > Date.now() - 10 * 60_000
      ) {
        const { rows: subscriptions } = await client.query(
          'SELECT endpoint, public_key, auth_key, time_zone FROM push_subscriptions WHERE user_id = $1',
          [row.recipient_user_id],
        )
        const payload = JSON.stringify({ id: row.notification_id })
        await Promise.all(
          subscriptions.map(async (sub) => {
            if (!validPushEndpoint(sub.endpoint) || inQuietHours(row.prefs, sub.time_zone)) return
            try {
              await webPush.sendNotification(
                { endpoint: sub.endpoint, keys: { p256dh: sub.public_key, auth: sub.auth_key } },
                payload,
                { vapidDetails, TTL: 120, timeout: 5000 },
              )
            } catch (error) {
              if ([404, 410].includes(error.statusCode)) {
                await client.query(
                  'DELETE FROM push_subscriptions WHERE endpoint = $1 AND user_id = $2',
                  [sub.endpoint, row.recipient_user_id],
                )
              } else if (error.statusCode === 429 || !error.statusCode || error.statusCode >= 500)
                failed = true
            }
          }),
        )
      }
      const retry = failed && row.push_attempts < 2
      await client.query(
        `UPDATE notifications SET push_pending = $2, push_attempts = push_attempts + 1,
        push_retry_at_utc = CASE WHEN $2 THEN CURRENT_TIMESTAMP + INTERVAL '30 seconds' END
        WHERE notification_id = $1`,
        [row.notification_id, retry],
      )
    }
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export function startPushWorker() {
  const config = vapidDetails()
  if (!config) return () => {}
  let busy = false
  const timer = setInterval(async () => {
    if (busy) return
    busy = true
    try {
      await deliverBatch(config)
    } catch {
      console.error('Browser push delivery could not process its queue.')
    } finally {
      busy = false
    }
  }, 3000)
  timer.unref()
  return () => clearInterval(timer)
}
