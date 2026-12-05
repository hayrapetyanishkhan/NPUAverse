import { app } from './app.js'
import { pool } from './db/pool.js'
import { startPushWorker } from './services/web-push.js'

const port = Number(process.env.API_PORT || 3001)
const host = process.env.API_HOST || '127.0.0.1'

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('API_PORT must be a valid TCP port')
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
