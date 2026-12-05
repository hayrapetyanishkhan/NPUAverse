import { readFile } from 'node:fs/promises'
import pg from 'pg'

import { databaseConfig } from '../src/db/config.js'

const { Client } = pg
const schemaPath = new URL('../../database/schema.sql', import.meta.url)

const client = new Client(databaseConfig())

try {
  await client.connect()

  const existing = await client.query("SELECT to_regclass('public.users') AS users_table")
  if (existing.rows[0].users_table !== null) {
    throw new Error(
      'The database already has NPUAverse tables. Initialization is for an empty database only.',
    )
  }

  await client.query(await readFile(schemaPath, 'utf8'))
  console.log('NPUAverse PostgreSQL schema is ready.')
} catch (error) {
  console.error('Database initialization failed:', error.message)
  process.exitCode = 1
} finally {
  await client.end()
}
