import pg from 'pg'

const { Pool } = pg

// pg reads PGHOST, PGPORT, PGUSER, PGPASSWORD, and PGDATABASE by default.
// DATABASE_URL can override them for a hosted PostgreSQL instance.
export const pool = new Pool({
  ...(process.env.DATABASE_URL ? { connectionString: process.env.DATABASE_URL } : {}),
  max: 10,
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 30000,
})

pool.on('error', (error) => {
  console.error('Unexpected PostgreSQL pool error:', error.message)
})
