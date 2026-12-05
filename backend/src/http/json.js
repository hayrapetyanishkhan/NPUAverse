export function httpError(message, status = 400) {
  return Object.assign(new Error(message), { status })
}

export function sendJson(response, status, body, headers = {}) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  })
  response.end(JSON.stringify(body))
}

export async function readJson(request, maxBytes = 16_384, sizeError = 'Request too large.') {
  const chunks = []
  let bytes = 0

  for await (const chunk of request) {
    const buffer = typeof chunk === 'string' ? Buffer.from(chunk) : chunk
    bytes += buffer.length
    if (bytes > maxBytes) throw httpError(sizeError, 413)
    chunks.push(buffer)
  }

  try {
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error()
    return body
  } catch {
    throw httpError('Invalid JSON.')
  }
}
