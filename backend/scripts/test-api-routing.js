import { request } from 'node:http'
import { app } from '../src/app.js'
import { pool } from '../src/db/pool.js'

const server = app.listen(0, '127.0.0.1')

try {
  await new Promise((resolve, reject) => {
    server.once('listening', resolve)
    server.once('error', reject)
  })

  const baseUrl = `http://127.0.0.1:${server.address().port}`
  const checks = [
    { path: '/api/health', expected: [200, 503] },
    { path: '/api/auth/me', expected: 401 },
    { path: '/api/me/avatar', method: 'PUT', body: '{}', expected: 401 },
    { path: '/api/me/profile', expected: 401 },
    { path: '/api/me/settings', expected: 401 },
    { path: '/api/me/sessions', expected: 401 },
    { path: '/api/me/blocked-users', expected: 401 },
    { path: '/api/me/password', method: 'POST', body: '{}', expected: 401 },
    { path: '/api/me/account', method: 'DELETE', body: '{}', expected: 401 },
    { path: '/api/avatars/00000000-0000-0000-0000-000000000000.png', expected: 401 },
    { path: '/api/posts', expected: 401 },
    { path: '/api/posts/saved', expected: 401 },
    { path: '/api/posts/1', expected: 401 },
    { path: '/api/resources', expected: 401 },
    { path: '/api/resources/1', method: 'PATCH', body: '{}', expected: 401 },
    { path: '/api/resources/1', method: 'DELETE', expected: 401 },
    { path: '/api/lecturer/assignments', expected: 401 },
    { path: '/api/lecturer/resource-requests', expected: 401 },
    { path: '/api/lecturer/resource-requests/1', method: 'PATCH', body: '{}', expected: 401 },
    { path: '/api/student/resource-assignments', expected: 401 },
    { path: '/api/student/resource-assignments/1/code', method: 'POST', body: '{}', expected: 401 },
    { path: '/api/student/resource-assignments/1/requests', method: 'POST', expected: 401 },
    { path: '/api/student/resource-requests/1', method: 'DELETE', expected: 401 },
    { path: '/api/connections/overview', expected: 401 },
    { path: '/api/connections/profile/1/activity', expected: 401 },
    { path: '/api/people/search?q=student', expected: 401 },
    { path: '/api/chats', expected: 401 },
    { path: '/api/chats/groups', method: 'POST', body: '{}', expected: 401 },
    { path: '/api/chats/1/leave', method: 'POST', expected: 401 },
    { path: '/api/chats/1/group', method: 'DELETE', expected: 401 },
    { path: '/api/chats/files/1', expected: 401 },
    { path: '/api/chats/1/members', method: 'POST', body: '{}', expected: 401 },
    { path: '/api/chats/1/members/2', method: 'DELETE', expected: 401 },
    { path: '/api/chats/1', method: 'DELETE', expected: 401 },
    { path: '/api/chats/1/restore', method: 'POST', expected: 401 },
    { path: '/api/chats/1/calls', method: 'POST', body: '{}', expected: 401 },
    { path: '/api/me/presence', method: 'POST', expected: 401 },
    { path: '/api/chats/presence', expected: 401 },
    { path: '/api/connections/requests/1', method: 'DELETE', expected: 401 },
    { path: '/api/chats/1/messages/1/reaction', method: 'PUT', body: '{}', expected: 401 },
    { path: '/api/chats/1/messages/1/reaction', method: 'DELETE', expected: 401 },
    { path: '/api/notifications', expected: 401 },
    { path: '/api/notifications/read-all', method: 'POST', expected: 401 },
    { path: '/api/comments/1', method: 'DELETE', expected: 401 },
    { path: '/api/comments/1/report', method: 'POST', body: '{}', expected: 401 },
    { path: '/api/admin/reports', expected: 401 },
    { path: '/api/admin/users', expected: 401 },
    { path: '/api/admin/academic-data', expected: 401 },
    { path: '/api/admin/users/1/student-group', method: 'PATCH', body: '{}', expected: 401 },
    { path: '/api/admin/users/1/lecturer-department', method: 'PATCH', body: '{}', expected: 401 },
    { path: '/api/admin/departments', method: 'POST', body: '{}', expected: 401 },
    { path: '/api/unknown', expected: 404 },
    { path: '/api/auth/login', method: 'POST', body: '{invalid', expected: 400 },
  ]

  for (const { path, method = 'GET', body, expected } of checks) {
    const response = await fetch(baseUrl + path, {
      method,
      ...(body ? { body, headers: { 'Content-Type': 'application/json' } } : {}),
    })

    const expectedStatuses = Array.isArray(expected) ? expected : [expected]

    if (!expectedStatuses.includes(response.status)) {
      throw new Error(
        `${method} ${path}: expected ${expectedStatuses.join(' or ')}, received ${response.status}`,
      )
    }
  }

  const crossOriginStatus = await new Promise((resolve, reject) => {
    const req = request(
      baseUrl + '/api/auth/logout',
      { method: 'POST', headers: { 'Sec-Fetch-Site': 'same-site' } },
      (response) => {
        response.resume()
        resolve(response.statusCode)
      },
    )
    req.on('error', reject)
    req.end()
  })
  if (crossOriginStatus !== 403) throw new Error('Cross-origin account changes must be rejected.')

  console.log('API routing passed.')
} finally {
  if (server.listening) {
    await new Promise((resolve) => server.close(resolve))
  }

  await pool.end()
}
