import { fileURLToPath } from 'node:url'
import express from 'express'

import { apiRouter } from './api/router.js'

export const app = express()
app.disable('x-powered-by')

if (process.env.RENDER === 'true') app.set('trust proxy', 1)

const readOnlyMethods = new Set(['GET', 'HEAD', 'OPTIONS'])

app.use('/api', (request, response, next) => {
  response.set('X-Content-Type-Options', 'nosniff')

  const fetchSite = request.get('Sec-Fetch-Site')
  if (!readOnlyMethods.has(request.method) && ['same-site', 'cross-site'].includes(fetchSite)) {
    return response.status(403).json({ error: 'Open NPUAverse directly to perform this action.' })
  }

  next()
})

// Keep request bodies as streams for the existing upload and auth handlers.
app.use('/api', apiRouter)

if (process.env.NODE_ENV === 'production') {
  const frontend = fileURLToPath(new URL('../../frontend/dist/', import.meta.url))
  app.use(
    express.static(frontend, {
      setHeaders(response, file) {
        response.setHeader('X-Content-Type-Options', 'nosniff')
        if (file.endsWith('/push-worker.js')) response.setHeader('Cache-Control', 'no-cache')
      },
    }),
  )
}

app.use((_request, response) => {
  response.status(404).json({ error: 'Not found' })
})

app.use((error, _request, response, _next) => {
  console.error('API request failed:', error.message)

  if (!response.headersSent) {
    response.status(error.status || 500).json({
      error: error.status ? error.message : 'Server error',
    })
  }
})
