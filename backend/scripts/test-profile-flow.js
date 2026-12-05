import { createHash, randomBytes } from 'node:crypto'

import { app } from '../src/app.js'
import { pool } from '../src/db/pool.js'
import { hashPassword } from '../src/services/passwords.js'

const suffix = randomBytes(5).toString('hex')
const ids = { users: [], posts: [] }
const server = app.listen(0, '127.0.0.1')
const assert = (condition, message) => {
  if (!condition) throw new Error(message)
}

async function makeUser(name) {
  const password = `Profile-password-${suffix}!`
  const row = await pool.query(
    `INSERT INTO users (email, password_hash, first_name, last_name, is_verified)
     VALUES ($1,$2,$3,'Test',TRUE) RETURNING user_id`,
    [`profile-${suffix}-${name}@polytechnic.am`, await hashPassword(password), name],
  )
  const id = row.rows[0].user_id
  ids.users.push(id)
  await pool.query(
    `INSERT INTO user_roles (user_id, role_id)
     SELECT $1, role_id FROM roles WHERE name = 'student'`,
    [id],
  )
  const token = randomBytes(32).toString('base64url')
  await pool.query(
    `INSERT INTO user_sessions (user_id, token_hash, expires_at_utc, user_agent)
     VALUES ($1,$2,CURRENT_TIMESTAMP + interval '1 day',$3)`,
    [id, createHash('sha256').update(token).digest('hex'), 'NPUAverse profile test'],
  )
  return { id, token, password }
}

try {
  await new Promise((resolve, reject) => {
    server.once('listening', resolve)
    server.once('error', reject)
  })
  const base = `http://127.0.0.1:${server.address().port}`
  const owner = await makeUser('Owner')
  const other = await makeUser('Other')

  async function call(actor, path, method = 'GET', body) {
    const response = await fetch(base + path, {
      method,
      headers: {
        Cookie: `npuaverse_session=${actor.token}`,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
    return { status: response.status, data: await response.json() }
  }

  assert(
    (await call(owner, '/api/me/profile')).data.profile.firstName === 'Owner',
    'Profile load failed.',
  )
  const updated = await call(owner, '/api/me/profile', 'PATCH', {
    firstName: 'Updated',
    lastName: 'Person',
    bio: 'Real profile bio',
  })
  assert(
    updated.status === 200 && updated.data.profile.bio === 'Real profile bio',
    'Profile save failed.',
  )

  const settings = {
    notificationSettings: { newMessages: false, connectionRequests: false },
    privacySettings: { showOnlineStatus: false },
    preferences: { language: 'hy' },
    adminNotificationSettings: {},
    adminPreferences: {},
  }
  assert(
    (await call(owner, '/api/me/settings', 'PUT', settings)).status === 200,
    'Settings save failed.',
  )
  assert(
    (await call(owner, '/api/me/settings')).data.settings.preferences.language === 'hy',
    'Settings did not persist.',
  )

  const suppressed = await pool.query(
    `INSERT INTO notifications (recipient_user_id, sender_user_id, notification_type, message_text)
     VALUES ($1, $2, 'connection_request', 'Test request') RETURNING notification_id`,
    [owner.id, other.id],
  )
  assert(!suppressed.rowCount, 'Disabled connection notifications were still created.')

  const sessions = await call(owner, '/api/me/sessions')
  assert(
    sessions.data.sessions.length === 1 && sessions.data.sessions[0].current,
    'Current session was not listed.',
  )
  assert(
    (await call(owner, '/api/me/sessions/others', 'DELETE')).status === 200,
    'Session revocation failed.',
  )

  assert(
    (await call(owner, '/api/me/blocked-users', 'POST', { userId: other.id })).status === 201,
    'Blocking failed.',
  )
  assert(
    (await call(owner, '/api/chats/private', 'POST', { recipientUserId: other.id })).status === 403,
    'Blocked user could be contacted.',
  )
  const avatarUrl = `/api/avatars/profile-test-${suffix}.png`
  await pool.query('UPDATE users SET avatar_url = $2 WHERE user_id = $1', [other.id, avatarUrl])
  assert(
    (await call(owner, '/api/me/blocked-users')).data.users.some(
      (user) => user.id === other.id && user.avatar === avatarUrl && user.name === 'Other Test',
    ),
    'Blocked user details did not match their account.',
  )
  assert(
    (await call(owner, `/api/me/blocked-users/${other.id}`, 'DELETE')).status === 200,
    'Unblocking failed.',
  )

  const newPassword = `New-profile-password-${suffix}!`
  assert(
    (
      await call(owner, '/api/me/password', 'POST', {
        currentPassword: 'wrong password',
        newPassword,
      })
    ).status === 403,
    'Wrong current password was accepted.',
  )
  assert(
    (
      await call(owner, '/api/me/password', 'POST', {
        currentPassword: owner.password,
        newPassword,
      })
    ).status === 200,
    'Password change failed.',
  )
  const login = await fetch(base + '/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: `profile-${suffix}-Owner@polytechnic.am`,
      password: newPassword,
    }),
  })
  assert(login.status === 200, 'New password did not sign in.')

  const post = await pool.query(
    `INSERT INTO posts (author_user_id, post_type, content, visibility)
     VALUES ($1, 'text', 'Persistent example post', 'public') RETURNING post_id`,
    [owner.id],
  )
  ids.posts.push(post.rows[0].post_id)
  assert(
    (await call(owner, '/api/me/account', 'DELETE', { password: 'wrong' })).status === 403,
    'Wrong deletion password was accepted.',
  )
  assert(
    (await call(owner, '/api/me/account', 'DELETE', { password: newPassword })).status === 200,
    'Account deletion failed.',
  )
  const deleted = await pool.query(
    'SELECT email, first_name, is_active, deleted_at_utc FROM users WHERE user_id = $1',
    [owner.id],
  )
  assert(
    deleted.rows[0].first_name === 'Deleted' &&
      !deleted.rows[0].is_active &&
      deleted.rows[0].deleted_at_utc &&
      !deleted.rows[0].email.includes('profile-'),
    'Personal account details were not removed.',
  )
  assert((await call(owner, '/api/me/profile')).status === 401, 'Deleted session stayed active.')
  const visiblePost = await call(other, `/api/posts/${ids.posts[0]}`)
  assert(
    visiblePost.status === 200 && visiblePost.data.post?.author === 'Deleted User',
    'Published content was not retained anonymously.',
  )

  console.log('Profile, settings, security, and anonymous deletion passed.')
} finally {
  try {
    if (ids.posts.length)
      await pool.query('DELETE FROM posts WHERE post_id = ANY($1::int[])', [ids.posts])
    if (ids.users.length)
      await pool.query('DELETE FROM users WHERE user_id = ANY($1::int[])', [ids.users])
  } finally {
    if (server.listening) await new Promise((resolve) => server.close(resolve))
    await pool.end()
  }
}
