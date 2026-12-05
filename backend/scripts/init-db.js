import { readFile } from 'node:fs/promises'
import pg from 'pg'

const { Client } = pg
const schemaPath = new URL('../../database/schema.sql', import.meta.url)
const migrations = [
  '001_security_settings.sql',
  '003_admin_email_allowlist.sql',
  '002_messaging_notifications.sql',
].map((file) => new URL(`../../database/migrations/${file}`, import.meta.url))
const upgrading = process.argv.includes('--upgrade-security')

const client = new Client(
  process.env.DATABASE_URL ? { connectionString: process.env.DATABASE_URL } : {},
)

try {
  await client.connect()

  const existing = await client.query("SELECT to_regclass('public.users') AS users_table")
  if (upgrading && existing.rows[0].users_table === null) {
    throw new Error('Initialize a new database with npm run db:init first.')
  }
  if (!upgrading && existing.rows[0].users_table !== null) {
    throw new Error(
      'The database already has NPUAverse tables. Initialization is for an empty database only.',
    )
  }

  const {
    rows: [state],
  } = await client.query(
    "SELECT to_regclass('public.admin_email_allowlist') IS NULL AS import_legacy_admins",
  )
  for (const file of upgrading ? migrations : [schemaPath]) {
    await client.query(await readFile(file, 'utf8'))
  }

  if (state.import_legacy_admins) {
    const addresses = (process.env.ADMIN_SIGNUP_EMAILS || '')
      .split(',')
      .map((address) => address.trim().toLowerCase())
      .filter((address) => address.length <= 255 && /^[^\s@]+@polytechnic\.am$/.test(address))
    await client.query(
      'INSERT INTO admin_email_allowlist (email) SELECT unnest($1::text[]) ON CONFLICT DO NOTHING',
      [addresses],
    )
  }

  console.log(
    upgrading ? 'NPUAverse database upgrades are ready.' : 'NPUAverse PostgreSQL schema is ready.',
  )
} catch (error) {
  console.error('Database initialization failed:', error.message)
  process.exitCode = 1
} finally {
  await client.end()
}
