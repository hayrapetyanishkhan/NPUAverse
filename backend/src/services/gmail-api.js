import nodemailer from 'nodemailer'

import { httpError } from '../http/json.js'

const mimeEncoder = nodemailer.createTransport({ streamTransport: true, buffer: true })
let cachedToken
let refreshing

export function gmailApiSettings() {
  const sender = process.env.GMAIL_USER?.trim()
  const clientId = process.env.GMAIL_CLIENT_ID?.trim()
  const clientSecret = process.env.GMAIL_CLIENT_SECRET?.trim()
  const refreshToken = process.env.GMAIL_REFRESH_TOKEN?.trim()

  if (!sender || !/^[^\s@]+@[^\s@]+$/.test(sender) || !clientId || !clientSecret || !refreshToken) {
    throw httpError('Gmail API delivery is not configured.', 503)
  }

  return { sender, clientId, clientSecret, refreshToken }
}

async function requestGoogle(url, options) {
  try {
    return await fetch(url, {
      ...options,
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    })
  } catch {
    throw httpError('Gmail API is temporarily unavailable.', 503)
  }
}

async function refreshAccessToken(settings) {
  const response = await requestGoogle('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      client_id: settings.clientId,
      client_secret: settings.clientSecret,
      refresh_token: settings.refreshToken,
      grant_type: 'refresh_token',
    }),
  })

  const result = await response.json().catch(() => null)
  if (!response.ok || !result?.access_token || !Number.isFinite(result.expires_in)) {
    console.error('Gmail OAuth token exchange failed (HTTP %s).', response.status)
    throw httpError('Gmail API authorization failed.', 503)
  }

  const token = { value: result.access_token, expiresAt: Date.now() + result.expires_in * 1000 }
  cachedToken = token
  return token
}

async function getAccessToken(settings) {
  if (cachedToken?.expiresAt > Date.now() + 60_000) return cachedToken

  refreshing ??= refreshAccessToken(settings).finally(() => {
    refreshing = null
  })

  return refreshing
}

async function sendMessage(token, raw) {
  return requestGoogle('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token.value}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw }),
  })
}

export async function sendWithGmailApi(settings, message) {
  const encoded = await mimeEncoder.sendMail({
    ...message,
    from: { name: 'NPUAverse', address: settings.sender },
    disableFileAccess: true,
    disableUrlAccess: true,
  })
  const raw = encoded.message.toString('base64url')
  const token = await getAccessToken(settings)
  let response = await sendMessage(token, raw)

  if (response.status === 401) {
    await response.body?.cancel()
    if (cachedToken === token) cachedToken = null
    response = await sendMessage(await getAccessToken(settings), raw)
  }

  await response.body?.cancel()
  if (!response.ok) {
    console.error('Gmail API send failed (HTTP %s).', response.status)
    throw httpError('Could not send the verification email.', 503)
  }
}
