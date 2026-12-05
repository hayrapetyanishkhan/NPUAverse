const windowMs = 15 * 60_000
const maxEntries = 25_000
const attempts = new Map()

export function allowAuthAttempt(address, scope, email, max) {
  const now = Date.now()
  const clientKey = JSON.stringify([scope, address])
  const emailKey = JSON.stringify([scope, address, email])

  for (const [key, limit] of [
    [clientKey, max * 10],
    [emailKey, max],
  ]) {
    const entry = attempts.get(key)
    if (entry && entry.expiresAt > now) {
      if (entry.count >= limit) return false
      entry.count++
      continue
    }

    if (attempts.size >= maxEntries && !attempts.has(key)) return false
    attempts.set(key, { count: 1, expiresAt: now + windowMs })
  }
  return true
}

export function discardExpiredEntries(entries, now = Date.now()) {
  for (const [key, entry] of entries) {
    if (entry.expiresAt <= now) entries.delete(key)
  }
}

setInterval(() => discardExpiredEntries(attempts), 60_000).unref()
