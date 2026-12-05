export function databaseConfig() {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) return {}

  const ca = process.env.DATABASE_SSL_CA
  if (!ca && process.env.RENDER !== 'true') return { connectionString }

  // pg lets SSL parameters in the URL replace the explicit TLS configuration.
  const url = new URL(connectionString)
  for (const name of ['sslmode', 'sslcert', 'sslkey', 'sslrootcert', 'ssl']) {
    url.searchParams.delete(name)
  }

  return {
    connectionString: url.href,
    ssl: { rejectUnauthorized: true, ...(ca ? { ca: ca.replace(/\\n/g, '\n') } : {}) },
  }
}
