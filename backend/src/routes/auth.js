import { allowAuthAttempt, discardExpiredEntries } from '../services/auth-rate-limit.js'
import { readJson, sendJson as reply } from '../http/json.js'
import { hashPassword, verifyPassword } from '../services/passwords.js'
import { digest, sessionCookie, sessionTokenHash } from '../services/session-token.js'
import { box } from '../db/box.js'
import { randomBytes, randomInt, createHmac, timingSafeEqual } from 'node:crypto'
import { pool } from '../db/pool.js'
import { otpDeliveryMode, sendOtpEmail } from '../services/otp-mail.js'
import { passwordPolicyError } from '../services/password-policy.js'
import { currentUser } from '../services/current-user.js'

const codeLifetimeMs = 5 * 60 * 1000
const resendDelayMs = 60 * 1000
const tokenLifetimeMs = 10 * 60 * 1000
const sessionLifetimeMs = 7 * 24 * 60 * 60 * 1000
const emailPattern = /^[^\s@]+@polytechnic\.am$/i
const codeDigest = (email, code) =>
  createHmac('sha256', process.env.REGISTRATION_CODE_SECRET)
    .update(`${email}:${code}`)
    .digest('hex')
const resetCodeDigest = (email, code) =>
  createHmac('sha256', process.env.REGISTRATION_CODE_SECRET)
    .update(`reset:${email}:${code}`)
    .digest('hex')
const signInCodeDigest = (email, code) =>
  createHmac('sha256', process.env.REGISTRATION_CODE_SECRET)
    .update(`admin-signin:${email}:${code}`)
    .digest('hex')
const normalizeEmail = (email) => (typeof email === 'string' ? email.trim().toLowerCase() : '')
async function adminEmailAllowed(email, executor) {
  const result = await box.run('auth/admin-email-allowed', [email], executor)
  return result.rows[0].allowed
}
const unknownResetRequests = new Map()
setInterval(() => discardExpiredEntries(unknownResetRequests), resendDelayMs).unref()
function codeTiming(createdAt, expiresAt) {
  return {
    expiresAt: expiresAt.toISOString(),
    resendAvailableAt: new Date(createdAt.getTime() + resendDelayMs).toISOString(),
  }
}
function resendWait(response, createdAt, expiresAt) {
  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((createdAt.getTime() + resendDelayMs - Date.now()) / 1000),
  )
  return reply(
    response,
    429,
    {
      error: 'Please wait before requesting another code.',
      retryAfterSeconds,
      ...codeTiming(createdAt, expiresAt),
    },
    {
      'Retry-After': String(retryAfterSeconds),
    },
  )
}
function limit(request, response, scope, max, email) {
  if (!allowAuthAttempt(request.ip || request.socket?.remoteAddress, scope, email, max)) {
    reply(response, 429, {
      error: 'Too many attempts. Try again later.',
    })
    return false
  }
  return true
}
async function session(client, userId, request) {
  const token = randomBytes(32).toString('base64url')
  await box.run(
    'auth/create-session',
    [
      userId,
      digest(token),
      new Date(Date.now() + sessionLifetimeMs),
      request.headers['user-agent']?.slice(0, 500) || null,
      request.ip || request.socket.remoteAddress || null,
    ],
    client,
  )
  return sessionCookie(token, sessionLifetimeMs / 1000)
}
function publicUser(row) {
  const roles = row.roles || [row.role]
  return {
    id: row.user_id,
    email: row.email,
    firstName: row.first_name,
    lastName: row.last_name,
    avatarUrl: row.avatar_url || null,
    role: roles[0],
    roles,
  }
}
export async function auth(request, response, path) {
  if (request.method === 'POST' && path === '/api/auth/register/start') {
    const { email: input, role } = await readJson(request)
    const email = normalizeEmail(input)
    if (!limit(request, response, 'register', 8, email)) return
    if (!emailPattern.test(email) || email.length > 255)
      return reply(response, 400, {
        error: 'Use a valid polytechnic.am email address.',
      })
    if (!['student', 'lecturer', 'admin'].includes(role))
      return reply(response, 400, {
        error: 'Choose a valid role.',
      })
    if (role === 'admin' && !(await adminEmailAllowed(email)))
      return reply(response, 403, {
        error: 'This address is not approved for administrator registration.',
      })
    const policy = await box.run('admin/get-security-settings')
    const verificationRequired = role === 'admin' || policy.rows[0].requireEmailVerification
    if (
      verificationRequired &&
      (!process.env.REGISTRATION_CODE_SECRET ||
        process.env.REGISTRATION_CODE_SECRET.startsWith('replace-with-'))
    )
      return reply(response, 503, {
        error: 'Email verification is not configured yet.',
      })
    const existing = await box.run('auth/find-user-email', [email])
    if (existing.rowCount)
      return reply(response, 409, {
        error: 'An account with this email already exists.',
      })
    const code = verificationRequired ? String(randomInt(0, 1_000_000)).padStart(6, '0') : null
    const client = await pool.connect()
    try {
      await client.query('begin')
      const result = await box.run(
        'auth/upsert-registration-challenge',
        [
          email,
          role,
          code ? codeDigest(email, code) : digest(randomBytes(32)),
          new Date(Date.now() + codeLifetimeMs),
        ],
        client,
      )
      if (!result.rowCount) {
        const previous = await box.run('auth/get-registration-cooldown', [email], client)
        await client.query('rollback')
        return resendWait(
          response,
          previous.rows[0].created_at_utc,
          previous.rows[0].expires_at_utc,
        )
      }
      if (!verificationRequired) {
        const registrationToken = randomBytes(32).toString('base64url')
        await box.run(
          'auth/allow-unverified-registration',
          [email, digest(registrationToken), new Date(Date.now() + tokenLifetimeMs)],
          client,
        )
        await client.query('commit')
        return reply(response, 200, { verificationRequired: false, registrationToken })
      }
      const deliveryMode = await sendOtpEmail({
        to: email,
        code,
        purpose: 'register',
      })
      await client.query('commit')
      const sent = result.rows[0]
      return reply(response, 200, {
        message: 'Verification code sent.',
        verificationRequired: true,
        deliveryMode,
        ...codeTiming(sent.created_at_utc, sent.expires_at_utc),
      })
    } catch (error) {
      await client.query('rollback')
      throw error
    } finally {
      client.release()
    }
  }
  if (request.method === 'POST' && path === '/api/auth/register/verify') {
    if (!process.env.REGISTRATION_CODE_SECRET)
      return reply(response, 503, {
        error: 'Registration is not configured yet.',
      })
    const { email: input, code } = await readJson(request)
    const email = normalizeEmail(input)
    if (!limit(request, response, 'verify', 20, email)) return
    if (!emailPattern.test(email) || !/^\d{6}$/.test(code))
      return reply(response, 400, {
        error: 'Invalid or expired verification code.',
      })
    const client = await pool.connect()
    try {
      await client.query('begin')
      const result = await box.run('auth/lock-registration-challenge', [email], client)
      const challenge = result.rows[0]
      if (
        !challenge ||
        challenge.attempts >= 5 ||
        challenge.expires_at_utc < new Date() ||
        challenge.completion_token_hash
      ) {
        await client.query('rollback')
        return reply(response, 400, {
          error: 'Invalid or expired verification code.',
        })
      }
      await box.run('auth/increment-registration-attempts', [email], client)
      const expected = Buffer.from(challenge.code_hash, 'hex')
      if (!timingSafeEqual(expected, Buffer.from(codeDigest(email, code), 'hex'))) {
        await client.query('commit')
        return reply(response, 400, {
          error: 'Invalid or expired verification code.',
        })
      }
      const token = randomBytes(32).toString('base64url')
      await box.run(
        'auth/verify-registration-challenge',
        [email, digest(token), new Date(Date.now() + tokenLifetimeMs)],
        client,
      )
      await client.query('commit')
      return reply(response, 200, {
        registrationToken: token,
      })
    } catch (error) {
      await client.query('rollback')
      throw error
    } finally {
      client.release()
    }
  }
  if (request.method === 'POST' && path === '/api/auth/register/complete') {
    const {
      email: input,
      registrationToken,
      firstName,
      lastName,
      password,
    } = await readJson(request)
    const email = normalizeEmail(input)
    const passwordError = passwordPolicyError(password)
    if (!limit(request, response, 'complete', 12, email)) return
    if (
      !emailPattern.test(email) ||
      typeof registrationToken !== 'string' ||
      typeof firstName !== 'string' ||
      typeof lastName !== 'string' ||
      !firstName.trim() ||
      !lastName.trim() ||
      firstName.length > 80 ||
      lastName.length > 80 ||
      passwordError
    ) {
      return reply(response, 400, {
        error: passwordError || 'Enter your name.',
      })
    }
    const client = await pool.connect()
    try {
      await client.query('begin')
      const result = await box.run('auth/lock-registration-challenge', [email], client)
      const challenge = result.rows[0]
      const policy = await box.run('admin/get-security-settings', [], client)
      if (
        !challenge ||
        (!challenge.verified_at_utc &&
          (policy.rows[0].requireEmailVerification || challenge.role_name === 'admin')) ||
        challenge.expires_at_utc < new Date() ||
        challenge.completion_token_hash !== digest(registrationToken)
      ) {
        await client.query('rollback')
        return reply(response, 400, {
          error: 'Registration has expired. Verify your email again.',
        })
      }
      if (challenge.role_name === 'admin' && !(await adminEmailAllowed(email, client))) {
        await client.query('rollback')
        return reply(response, 403, {
          error: 'Administrator registration is not approved.',
        })
      }
      const passwordHash = await hashPassword(password)
      const user = await box.run(
        'auth/create-user',
        [
          email,
          passwordHash,
          firstName.trim(),
          lastName.trim(),
          Boolean(challenge.verified_at_utc),
        ],
        client,
      )
      await box.run('auth/add-user-role', [user.rows[0].user_id, challenge.role_name], client)
      await box.run('auth/delete-registration-challenge', [email], client)
      const cookie = await session(client, user.rows[0].user_id, request)
      await client.query('commit')
      return reply(
        response,
        201,
        {
          user: publicUser({
            ...user.rows[0],
            roles: [challenge.role_name],
          }),
        },
        {
          'Set-Cookie': cookie,
        },
      )
    } catch (error) {
      await client.query('rollback')
      if (error.code === '23505')
        return reply(response, 409, {
          error: 'An account with this email already exists.',
        })
      throw error
    } finally {
      client.release()
    }
  }
  if (request.method === 'POST' && path === '/api/auth/admin-code/start') {
    const { email: input } = await readJson(request)
    const email = normalizeEmail(input)
    if (!limit(request, response, 'admin-code-start', 6, email)) return
    if (!emailPattern.test(email) || email.length > 255) {
      return reply(response, 400, { error: 'Use a valid polytechnic.am email address.' })
    }
    const message = 'If this address belongs to an approved admin, a sign-in code has been sent.'
    if (!process.env.REGISTRATION_CODE_SECRET)
      return reply(response, 503, { error: 'Email verification is not configured.' })
    otpDeliveryMode()
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const result = await box.run(
        'auth/create-admin-signin-code',
        [email, signInCodeDigest(email, code), new Date(Date.now() + codeLifetimeMs)],
        client,
      )
      if (result.rowCount) await sendOtpEmail({ to: email, code, purpose: 'admin-signin' })
      await client.query('COMMIT')
      return reply(response, 200, { message })
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  if (request.method === 'POST' && path === '/api/auth/admin-code/verify') {
    const { email: input, code } = await readJson(request)
    const email = normalizeEmail(input)
    if (!limit(request, response, 'admin-code-verify', 15, email)) return
    const invalid = { error: 'Invalid or expired sign-in code.' }
    if (
      !emailPattern.test(email) ||
      typeof code !== 'string' ||
      !/^\d{6}$/.test(code) ||
      !process.env.REGISTRATION_CODE_SECRET
    )
      return reply(response, 401, invalid)
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const result = await box.run('auth/lock-admin-signin-code', [email], client)
      const challenge = result.rows[0]
      if (!challenge) {
        await client.query('ROLLBACK')
        return reply(response, 401, invalid)
      }
      if (
        !timingSafeEqual(
          Buffer.from(challenge.code_hash, 'hex'),
          Buffer.from(signInCodeDigest(email, code), 'hex'),
        )
      ) {
        await box.run('auth/fail-admin-signin-code', [challenge.user_id], client)
        await client.query('COMMIT')
        return reply(response, 401, invalid)
      }
      await box.run('auth/delete-admin-signin-code', [challenge.user_id], client)
      const account = await box.run('auth/find-login-user', [email], client)
      const cookie = await session(client, challenge.user_id, request)
      await client.query('COMMIT')
      return reply(response, 200, { user: publicUser(account.rows[0]) }, { 'Set-Cookie': cookie })
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  if (request.method === 'POST' && path === '/api/auth/login') {
    const { email: input, password } = await readJson(request)
    const email = normalizeEmail(input)
    if (!limit(request, response, 'login', 15, email)) return
    if (
      !emailPattern.test(email) ||
      email.length > 255 ||
      typeof password !== 'string' ||
      password.length > 128
    )
      return reply(response, 401, {
        error: 'Invalid email or password.',
      })
    const result = await box.run('auth/find-login-user', [email])
    const user = result.rows[0]
    if (
      !user ||
      !(await verifyPassword(password, user.password_hash)) ||
      !user.is_active ||
      (!user.is_verified && !user.email_access_allowed) ||
      (user.roles.includes('admin') && (!user.is_verified || !(await adminEmailAllowed(email))))
    )
      return reply(response, 401, {
        error: 'Invalid email or password.',
      })
    const cookie = await session(pool, user.user_id, request)
    return reply(
      response,
      200,
      {
        user: publicUser(user),
      },
      {
        'Set-Cookie': cookie,
      },
    )
  }
  if (request.method === 'GET' && path === '/api/auth/me') {
    const user = await currentUser(request)
    return user
      ? reply(response, 200, {
          user: publicUser(user),
        })
      : reply(response, 401, {
          error: 'Not signed in.',
        })
  }
  if (request.method === 'POST' && path === '/api/auth/password-reset/start') {
    const { email: input } = await readJson(request)
    const email = normalizeEmail(input)
    if (!limit(request, response, 'reset-start', 6, email)) return
    if (!emailPattern.test(email) || email.length > 255)
      return reply(response, 400, {
        error: 'Use a valid polytechnic.am email address.',
      })
    if (
      !process.env.REGISTRATION_CODE_SECRET ||
      process.env.REGISTRATION_CODE_SECRET.startsWith('replace-with-')
    )
      return reply(response, 503, {
        error: 'Password reset is not configured yet.',
      })
    const deliveryMode = otpDeliveryMode()
    const message = 'If this account exists, a password reset code has been sent.'
    const unknownRequest = unknownResetRequests.get(email)
    if (unknownRequest && Date.now() < unknownRequest.expiresAt) {
      return resendWait(
        response,
        new Date(unknownRequest.createdAt),
        new Date(unknownRequest.createdAt + codeLifetimeMs),
      )
    }
    const result = await box.run('auth/find-password-reset-user', [email])
    if (!result.rowCount) {
      const createdAt = new Date()
      if (unknownResetRequests.size < 25_000) {
        unknownResetRequests.set(email, {
          createdAt: createdAt.getTime(),
          expiresAt: createdAt.getTime() + resendDelayMs,
        })
      }
      return reply(response, 200, {
        message,
        deliveryMode,
        ...codeTiming(createdAt, new Date(createdAt.getTime() + codeLifetimeMs)),
      })
    }
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
    const client = await pool.connect()
    try {
      await client.query('begin')
      await box.run('auth/lock-user-by-id', [result.rows[0].user_id], client)
      const previous = await box.run('auth/get-reset-cooldown', [result.rows[0].user_id], client)
      if (
        previous.rowCount &&
        previous.rows[0].created_at_utc.getTime() + resendDelayMs > Date.now()
      ) {
        await client.query('rollback')
        return resendWait(
          response,
          previous.rows[0].created_at_utc,
          previous.rows[0].expires_at_utc,
        )
      }
      await box.run('auth/delete-reset-codes', [result.rows[0].user_id], client)
      const sent = await box.run(
        'auth/create-reset-code',
        [
          result.rows[0].user_id,
          resetCodeDigest(email, code),
          new Date(Date.now() + codeLifetimeMs),
        ],
        client,
      )
      await sendOtpEmail({
        to: email,
        code,
        purpose: 'reset',
      })
      await client.query('commit')
      return reply(response, 200, {
        message,
        deliveryMode,
        ...codeTiming(sent.rows[0].created_at_utc, sent.rows[0].expires_at_utc),
      })
    } catch (error) {
      await client.query('rollback')
      throw error
    } finally {
      client.release()
    }
  }
  if (request.method === 'POST' && path === '/api/auth/password-reset/verify') {
    const { email: input, code } = await readJson(request)
    const email = normalizeEmail(input)
    if (!limit(request, response, 'reset-verify', 20, email)) return
    if (!process.env.REGISTRATION_CODE_SECRET || !emailPattern.test(email) || !/^\d{6}$/.test(code))
      return reply(response, 400, {
        error: 'Invalid or expired verification code.',
      })
    const client = await pool.connect()
    try {
      await client.query('begin')
      const result = await box.run('auth/lock-reset-code-for-verify', [email], client)
      const challenge = result.rows[0]
      if (!challenge || challenge.attempts >= 5 || challenge.expires_at_utc < new Date()) {
        await client.query('rollback')
        return reply(response, 400, {
          error: 'Invalid or expired verification code.',
        })
      }
      await box.run('auth/increment-reset-attempts', [challenge.password_reset_id], client)
      if (
        !timingSafeEqual(
          Buffer.from(challenge.reset_code_hash, 'hex'),
          Buffer.from(resetCodeDigest(email, code), 'hex'),
        )
      ) {
        await client.query('commit')
        return reply(response, 400, {
          error: 'Invalid or expired verification code.',
        })
      }
      const token = randomBytes(32).toString('base64url')
      await box.run(
        'auth/verify-reset-code',
        [challenge.password_reset_id, digest(token), new Date(Date.now() + tokenLifetimeMs)],
        client,
      )
      await client.query('commit')
      return reply(response, 200, {
        resetToken: token,
      })
    } catch (error) {
      await client.query('rollback')
      throw error
    } finally {
      client.release()
    }
  }
  if (request.method === 'POST' && path === '/api/auth/password-reset/complete') {
    const { email: input, resetToken, newPassword } = await readJson(request)
    const email = normalizeEmail(input)
    const passwordError = passwordPolicyError(newPassword)
    if (!limit(request, response, 'reset-complete', 12, email)) return
    if (
      !emailPattern.test(email) ||
      typeof resetToken !== 'string' ||
      resetToken.length < 32 ||
      passwordError
    ) {
      return reply(response, 400, {
        error: passwordError || 'Enter a valid reset token.',
      })
    }
    const client = await pool.connect()
    try {
      await client.query('begin')
      await box.run('auth/lock-user-by-email', [email], client)
      const result = await box.run(
        'auth/find-verified-reset-token',
        [email, digest(resetToken)],
        client,
      )
      const challenge = result.rows[0]
      if (!challenge) {
        await client.query('rollback')
        return reply(response, 400, {
          error: 'Password reset has expired. Start again.',
        })
      }
      await box.run(
        'auth/update-password',
        [challenge.user_id, await hashPassword(newPassword)],
        client,
      )
      await box.run('admin/verify-user', [challenge.user_id], client)
      await box.run('auth/delete-admin-signin-code', [challenge.user_id], client)
      await box.run('auth/revoke-user-sessions', [challenge.user_id], client)
      await box.run('auth/delete-reset-codes', [challenge.user_id], client)
      await client.query('commit')
      return reply(response, 200, {
        message: 'Password updated. Sign in with your new password.',
      })
    } catch (error) {
      await client.query('rollback')
      throw error
    } finally {
      client.release()
    }
  }
  if (request.method === 'POST' && path === '/api/auth/logout') {
    const tokenHash = sessionTokenHash(request)
    if (tokenHash) await box.run('auth/revoke-session-by-token', [tokenHash])
    return reply(
      response,
      200,
      {
        message: 'Signed out.',
      },
      {
        'Set-Cookie': sessionCookie(),
      },
    )
  }
  return false
}
