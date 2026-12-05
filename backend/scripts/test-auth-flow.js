import { randomBytes } from 'node:crypto'
import { pool } from '../src/db/pool.js'

if (process.env.OTP_EMAIL_PROVIDER !== 'mailpit') {
  throw new Error('This integration test requires the local Mailpit inbox.')
}

const email = `auth-check-${randomBytes(8).toString('hex')}@polytechnic.am`
const firstPassword = `Initial-${randomBytes(12).toString('hex')}`
const secondPassword = `Changed-${randomBytes(12).toString('hex')}`
const api = `http://127.0.0.1:${process.env.API_PORT || 3001}`

async function request(path, body, cookie) {
  const response = await fetch(api + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  return {
    status: response.status,
    data: await response.json(),
    cookie: response.headers.get('set-cookie'),
    retryAfter: response.headers.get('retry-after'),
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

function assertFiveMinuteExpiry(expiresAt) {
  const seconds = (Date.parse(expiresAt) - Date.now()) / 1000
  assert(seconds > 280 && seconds <= 300, 'Code expiry is not five minutes')
}

async function inboxCode(subject) {
  for (let attempt = 0; attempt < 20; attempt++) {
    const response = await fetch('http://127.0.0.1:8025/api/v1/messages?limit=50')
    const messages = (await response.json()).messages || []
    const message = messages.find(
      (item) =>
        item.Subject === subject && item.To?.some((recipient) => recipient.Address === email),
    )
    const code = message?.Snippet?.match(/\b\d{6}\b/)?.[0]
    if (code) return code
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  throw new Error(`Test message did not arrive: ${subject}`)
}

try {
  const start = await request('/api/auth/register/start', { email, role: 'student' })
  assert(
    start.status === 200 && start.data.expiresAt && start.data.resendAvailableAt,
    `Registration start: ${start.status}`,
  )
  assertFiveMinuteExpiry(start.data.expiresAt)
  const earlyRegistrationResend = await request('/api/auth/register/start', {
    email,
    role: 'student',
  })
  assert(
    earlyRegistrationResend.status === 429 && Number(earlyRegistrationResend.retryAfter) > 0,
    'Registration resend was not delayed',
  )
  const firstCode = await inboxCode('NPUAverse registration code')
  await pool.query(
    `update registration_challenges set created_at_utc = current_timestamp - interval '61 seconds',
    expires_at_utc = current_timestamp - interval '1 second' where email = $1`,
    [email],
  )
  assert(
    (await request('/api/auth/register/verify', { email, code: firstCode })).status === 400,
    'Expired registration code worked',
  )
  const registrationResend = await request('/api/auth/register/start', { email, role: 'student' })
  assert(registrationResend.status === 200, `Registration resend: ${registrationResend.status}`)
  const code = await inboxCode('NPUAverse registration code')
  const verified = await request('/api/auth/register/verify', { email, code })
  assert(
    verified.status === 200 && verified.data.registrationToken,
    `Registration verify: ${verified.status}`,
  )
  const completed = await request('/api/auth/register/complete', {
    email,
    registrationToken: verified.data.registrationToken,
    firstName: 'Auth',
    lastName: 'Check',
    password: firstPassword,
  })
  assert(
    completed.status === 201 && completed.data.user.roles.includes('student'),
    `Registration complete: ${completed.status}`,
  )
  const oldCookie = completed.cookie?.split(';')[0]
  assert(oldCookie, 'Registration did not create a session')

  const userId = completed.data.user.id
  assert(
    (await pool.query('SELECT 1 FROM students WHERE user_id = $1', [userId])).rowCount === 1,
    'Student registration did not create an academic profile',
  )
  await pool.query(
    `insert into user_roles (user_id, role_id)
    select $1, role_id from roles where name = 'lecturer'`,
    [userId],
  )
  assert(
    (await pool.query('SELECT 1 FROM lecturers WHERE user_id = $1', [userId])).rowCount === 1,
    'Adding a lecturer role did not create an academic profile',
  )
  const login = await request('/api/auth/login', { email, password: firstPassword })
  assert(
    login.status === 200 && login.data.user.roles.length === 2,
    `Multi-role login: ${login.status}`,
  )
  const me = await request('/api/auth/me', null, login.cookie?.split(';')[0])
  assert(me.status === 200 && me.data.user.roles.length === 2, `Multi-role session: ${me.status}`)

  const resetStart = await request('/api/auth/password-reset/start', { email })
  assert(
    resetStart.status === 200 && resetStart.data.expiresAt && resetStart.data.resendAvailableAt,
    `Reset start: ${resetStart.status}`,
  )
  assertFiveMinuteExpiry(resetStart.data.expiresAt)
  const earlyResetResend = await request('/api/auth/password-reset/start', { email })
  assert(
    earlyResetResend.status === 429 && Number(earlyResetResend.retryAfter) > 0,
    'Password-reset resend was not delayed',
  )
  const firstResetCode = await inboxCode('NPUAverse password reset code')
  await pool.query(
    `update password_reset_codes set created_at_utc = current_timestamp - interval '61 seconds',
    expires_at_utc = current_timestamp - interval '1 second' where user_id = $1 and is_used = false`,
    [userId],
  )
  assert(
    (await request('/api/auth/password-reset/verify', { email, code: firstResetCode })).status ===
      400,
    'Expired reset code worked',
  )
  const resetResend = await request('/api/auth/password-reset/start', { email })
  assert(resetResend.status === 200, `Reset resend: ${resetResend.status}`)
  const resetCode = await inboxCode('NPUAverse password reset code')
  const wrong = await request('/api/auth/password-reset/verify', {
    email,
    code: resetCode === '000000' ? '111111' : '000000',
  })
  assert(wrong.status === 400, `Wrong reset code: ${wrong.status}`)
  const resetVerified = await request('/api/auth/password-reset/verify', { email, code: resetCode })
  assert(
    resetVerified.status === 200 && resetVerified.data.resetToken,
    `Reset verify: ${resetVerified.status}`,
  )
  const resetComplete = await request('/api/auth/password-reset/complete', {
    email,
    resetToken: resetVerified.data.resetToken,
    newPassword: secondPassword,
  })
  assert(resetComplete.status === 200, `Reset complete: ${resetComplete.status}`)
  assert(
    (await request('/api/auth/me', null, oldCookie)).status === 401,
    'Password reset did not revoke the old session',
  )
  assert(
    (await request('/api/auth/login', { email, password: firstPassword })).status === 401,
    'Old password still works',
  )
  assert(
    (await request('/api/auth/login', { email, password: secondPassword })).status === 200,
    'New password does not work',
  )
  assert(
    (
      await request('/api/auth/password-reset/complete', {
        email,
        resetToken: resetVerified.data.resetToken,
        newPassword: firstPassword,
      })
    ).status === 400,
    'Reset token could be reused',
  )
  console.log('Registration, sign-in, multiple roles, and password reset passed.')
} finally {
  await pool.query('delete from users where lower(email) = $1', [email])
  await pool.query('delete from registration_challenges where email = $1', [email])
  await pool.end()
}
