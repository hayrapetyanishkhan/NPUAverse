import pg from 'pg'

import { databaseConfig } from './config.js'

const { Pool } = pg

// pg reads PGHOST, PGPORT, PGUSER, PGPASSWORD, and PGDATABASE by default.
// DATABASE_URL can override them for a hosted PostgreSQL instance.
export const pool = new Pool({
  ...databaseConfig(),
  max: 10,
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 30000,
})

pool.on('error', (error) => {
  console.error('Unexpected PostgreSQL pool error:', error.message)
})
