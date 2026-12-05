import { box } from '../db/box.js'

export async function health(request, response) {
  try {
    const result = await box.run('system/schema-ready')
    const ready = result.rows[0].schema_ready
    response.writeHead(ready ? 200 : 503, { 'Content-Type': 'application/json' })
    response.end(JSON.stringify({ status: ready ? 'ok' : 'schema_missing' }))
  } catch (error) {
    console.error('PostgreSQL health check failed:', error.message)
    response.writeHead(503, { 'Content-Type': 'application/json' })
    response.end(JSON.stringify({ status: 'database_unavailable' }))
  }
}
