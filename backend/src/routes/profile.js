import { httpError as fail, readJson, sendJson as json } from '../http/json.js'
import { hashPassword, verifyPassword } from '../services/passwords.js'
import { sessionCookie, sessionTokenHash } from '../services/session-token.js'
import { unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { box } from '../db/box.js'
import { pool } from '../db/pool.js'
import { currentUser } from '../services/current-user.js'
import { passwordPolicyError } from '../services/password-policy.js'

const avatarDirectory = fileURLToPath(new URL('../../uploads/avatars/', import.meta.url))

function settingsObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw fail('Invalid settings.')
  if (JSON.stringify(value).length > 8_000) throw fail('Settings are too large.')
  return value
}

export async function profile(request, response, path) {
  const user = await currentUser(request)
  if (!user) return json(response, 401, { error: 'Sign in to continue.' })
  const userId = user.user_id

  if (request.method === 'POST' && path === '/api/me/presence') {
    const result = await box.run('profile/touch-own-session', [sessionTokenHash(request), userId])
    return result.rowCount
      ? json(response, 200, { ok: true })
      : json(response, 401, { error: 'Sign in to continue.' })
  }

  if (request.method === 'GET' && path === '/api/me/profile') {
    const result = await box.run('profile/get-own', [userId])
    return json(response, 200, { profile: result.rows[0] })
  }

  if (request.method === 'PATCH' && path === '/api/me/profile') {
    const body = await readJson(request)
    const firstName = typeof body?.firstName === 'string' ? body.firstName.trim() : ''
    const lastName = typeof body?.lastName === 'string' ? body.lastName.trim() : ''
    const bio = typeof body?.bio === 'string' ? body.bio.trim() : ''
    if (
      !firstName ||
      !lastName ||
      firstName.length > 80 ||
      lastName.length > 80 ||
      bio.length > 500
    )
      throw fail('Enter a valid name and bio.')
    await box.run('profile/update-own', [userId, firstName, lastName, bio])
    const result = await box.run('profile/get-own', [userId])
    return json(response, 200, { profile: result.rows[0] })
  }

  if (request.method === 'GET' && path === '/api/me/settings') {
    const result = await box.run('profile/get-settings', [userId])
    return json(response, 200, {
      settings: result.rows[0] || {
        notificationSettings: {},
        privacySettings: {},
        preferences: {},
        adminNotificationSettings: {},
        adminPreferences: {},
      },
    })
  }

  if (request.method === 'PUT' && path === '/api/me/settings') {
    const body = await readJson(request)
    const values = [
      'notificationSettings',
      'privacySettings',
      'preferences',
      'adminNotificationSettings',
      'adminPreferences',
    ].map((key) => settingsObject(body?.[key]))
    const result = await box.run('profile/upsert-settings', [userId, ...values.map(JSON.stringify)])
    return json(response, 200, { settings: result.rows[0] })
  }

  if (request.method === 'POST' && path === '/api/me/password') {
    const { currentPassword, newPassword } = await readJson(request)
    const passwordError = passwordPolicyError(newPassword)
    if (typeof currentPassword !== 'string' || passwordError)
      throw fail(passwordError || 'Enter your current password.')
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const existing = await box.run('profile/lock-password', [userId], client)
      if (!(await verifyPassword(currentPassword, existing.rows[0].password_hash)))
        throw fail('Current password is incorrect.', 403)
      await box.run('auth/update-password', [userId, await hashPassword(newPassword)], client)
      await box.run('profile/revoke-other-sessions', [userId, sessionTokenHash(request)], client)
      await client.query('COMMIT')
      return json(response, 200, { ok: true })
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  if (request.method === 'DELETE' && path === '/api/me/account') {
    const { password } = await readJson(request)
    if (typeof password !== 'string') throw fail('Enter your password.')
    const client = await pool.connect()
    let oldAvatar = null
    try {
      await client.query('BEGIN')
      const existing = await box.run('profile/lock-password', [userId], client)
      if (!(await verifyPassword(password, existing.rows[0].password_hash)))
        throw fail('Password is incorrect.', 403)
      const own = await box.run('profile/get-own', [userId], client)
      oldAvatar = own.rows[0].avatarUrl
      await box.run('profile/delete-own-notifications', [userId], client)
      await box.run('profile/anonymize-sent-notifications', [userId], client)
      await box.run('profile/clear-private-account-data', [userId], client)
      await box.run('profile/anonymize-account', [userId], client)
      await client.query('COMMIT')
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
    const avatar = /^\/api\/avatars\/([a-f0-9-]{36}\.(?:jpg|png|gif|webp))$/.exec(oldAvatar || '')
    if (avatar) await unlink(join(avatarDirectory, avatar[1])).catch(() => {})
    return json(
      response,
      200,
      { ok: true },
      {
        'Set-Cookie': sessionCookie(),
      },
    )
  }

  if (request.method === 'GET' && path === '/api/me/sessions') {
    const result = await box.run('profile/list-sessions', [userId, sessionTokenHash(request)])
    return json(response, 200, { sessions: result.rows })
  }

  if (request.method === 'DELETE' && path === '/api/me/sessions/others') {
    await box.run('profile/revoke-other-sessions', [userId, sessionTokenHash(request)])
    return json(response, 200, { ok: true })
  }

  const session = /^\/api\/me\/sessions\/(\d+)$/.exec(path)
  if (request.method === 'DELETE' && session) {
    const result = await box.run('profile/revoke-session', [
      userId,
      Number(session[1]),
      sessionTokenHash(request),
    ])
    if (!result.rowCount) throw fail('Session not found.', 404)
    return json(response, 200, { ok: true })
  }

  if (request.method === 'GET' && path === '/api/me/blocked-users') {
    const result = await box.run('profile/list-blocked', [userId])
    return json(response, 200, { users: result.rows })
  }

  if (request.method === 'POST' && path === '/api/me/blocked-users') {
    const { userId: blockedId } = await readJson(request)
    if (!Number.isInteger(blockedId) || blockedId === userId) throw fail('Choose another user.')
    const result = await box.run('profile/block-user', [userId, blockedId])
    if (!result.rowCount) throw fail('User not found or already blocked.', 404)
    return json(response, 201, { ok: true })
  }

  const blocked = /^\/api\/me\/blocked-users\/(\d+)$/.exec(path)
  if (request.method === 'DELETE' && blocked) {
    const result = await box.run('profile/unblock-user', [userId, Number(blocked[1])])
    if (!result.rowCount) throw fail('Blocked user not found.', 404)
    return json(response, 200, { ok: true })
  }
}
