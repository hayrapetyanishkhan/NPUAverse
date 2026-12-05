import nodemailer from 'nodemailer'

import { gmailApiSettings, sendWithGmailApi } from './gmail-api.js'

class MailConfigurationError extends Error {
  status = 503
}

function mailSettings() {
  const hosted = process.env.RENDER === 'true'
  const provider = process.env.OTP_EMAIL_PROVIDER || (hosted ? 'gmail-api' : 'gmail')

  if (provider === 'gmail-api') {
    return { mode: 'email', gmailApi: gmailApiSettings() }
  }

  if (hosted)
    throw new MailConfigurationError('Render requires the Gmail API for verification emails.')

  if (provider === 'gmail') {
    const user = process.env.GMAIL_USER?.trim()
    const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, '')
    if (!user || !pass) {
      throw new MailConfigurationError('Gmail email delivery is not configured yet.')
    }
    return {
      mode: 'email',
      from: { name: 'NPUAverse', address: user },
      transport: { service: 'gmail', auth: { user, pass } },
    }
  }

  if (provider === 'mailpit') {
    const host = process.env.SMTP_HOST || '127.0.0.1'
    const port = Number(process.env.SMTP_PORT || 1025)
    if (
      process.env.NODE_ENV === 'production' ||
      !['127.0.0.1', 'localhost'].includes(host) ||
      !Number.isInteger(port) ||
      port < 1 ||
      port > 65535
    ) {
      throw new MailConfigurationError('The local test inbox is not configured safely.')
    }
    return {
      mode: 'local-test',
      from: process.env.SMTP_FROM || 'NPUAverse Test <noreply@npuaverse.local>',
      transport: { host, port, secure: false },
    }
  }

  throw new MailConfigurationError('Choose a valid OTP email provider.')
}

export function otpDeliveryMode() {
  return mailSettings().mode
}

export async function sendOtpEmail({ to, code, purpose }) {
  const label =
    purpose === 'reset'
      ? 'password reset'
      : purpose === 'admin-signin'
        ? 'admin sign-in'
        : 'registration'
  const { mode, from, transport, gmailApi } = mailSettings()
  const message = {
    to,
    subject: `NPUAverse ${label} code`,
    text: `Your NPUAverse ${label} code is ${code}. It expires in 5 minutes. If you did not request this, you can ignore this email.`,
  }
  if (gmailApi) {
    await sendWithGmailApi(gmailApi, message)
  } else {
    const mailer = nodemailer.createTransport({
      ...transport,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    })
    await mailer.sendMail({ ...message, from })
  }
  return mode
}
