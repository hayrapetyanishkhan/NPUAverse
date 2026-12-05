import { app } from './app.js'
import { pool } from './db/pool.js'
import { otpDeliveryMode } from './services/otp-mail.js'
import { validateUploadStorage } from './services/uploads.js'
import { startPushWorker } from './services/web-push.js'

const hosted = process.env.RENDER === 'true'
if (hosted) {
  if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL on Render.')
  if (!process.env.REGISTRATION_CODE_SECRET || process.env.REGISTRATION_CODE_SECRET.length < 32) {
    throw new Error('Set a random REGISTRATION_CODE_SECRET of at least 32 characters on Render.')
  }
  if (process.env.NODE_ENV !== 'production') throw new Error('Set NODE_ENV=production on Render.')
  validateUploadStorage()
  otpDeliveryMode()
}
const port = Number(process.env.PORT || process.env.API_PORT || 3001)
const host = hosted ? '0.0.0.0' : process.env.API_HOST || '127.0.0.1'

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT or API_PORT must be a valid TCP port')
}

const server = app.listen(port, host, () => {
  console.log(`NPUAverse API listening on http://${host}:${port}`)
})

const stopPushWorker = startPushWorker()

async function shutdown() {
  stopPushWorker()
  server.close()
  await pool.end()
}

process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)
