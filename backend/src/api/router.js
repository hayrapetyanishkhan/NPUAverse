import { Router } from 'express'

import { auth } from '../routes/auth.js'
import { admin } from '../routes/admin.js'
import { avatars } from '../routes/avatars.js'
import { connections } from '../routes/connections.js'
import { health } from '../routes/health.js'
import { posts } from '../routes/posts.js'
import { push } from '../routes/push.js'
import { profile } from '../routes/profile.js'
import { resources } from '../routes/resources.js'
import { social } from '../routes/social.js'

export const apiRouter = Router()

// Existing handlers still own validation, authorization, and database work.
// The router makes every public endpoint explicit in one place.
function handle(handler) {
  return async (request, response, next) => {
    const path = new URL(request.originalUrl, 'http://localhost').pathname

    await handler(request, response, path)

    if (!response.writableEnded) next()
  }
}

// Health and authentication
apiRouter.get('/health', handle(health))

apiRouter.post('/auth/register/start', handle(auth))
apiRouter.post('/auth/register/verify', handle(auth))
apiRouter.post('/auth/register/complete', handle(auth))
apiRouter.post('/auth/login', handle(auth))
apiRouter.post('/auth/admin-code/start', handle(auth))
apiRouter.post('/auth/admin-code/verify', handle(auth))
apiRouter.get('/auth/me', handle(auth))
apiRouter.post('/auth/password-reset/start', handle(auth))
apiRouter.post('/auth/password-reset/verify', handle(auth))
apiRouter.post('/auth/password-reset/complete', handle(auth))
apiRouter.post('/auth/logout', handle(auth))
apiRouter.put('/me/avatar', handle(avatars))
apiRouter.get('/me/profile', handle(profile))
apiRouter.patch('/me/profile', handle(profile))
apiRouter.get('/me/settings', handle(profile))
apiRouter.put('/me/settings', handle(profile))
apiRouter.post('/me/presence', handle(profile))
apiRouter.post('/me/password', handle(profile))
apiRouter.delete('/me/account', handle(profile))
apiRouter.get('/me/sessions', handle(profile))
apiRouter.delete('/me/sessions/others', handle(profile))
apiRouter.delete('/me/sessions/:sessionId', handle(profile))
apiRouter.get('/me/blocked-users', handle(profile))
apiRouter.post('/me/blocked-users', handle(profile))
apiRouter.delete('/me/blocked-users/:userId', handle(profile))
apiRouter.get('/avatars/:fileId', handle(avatars))

// Posts, quizzes, and notifications
apiRouter.get('/academic-groups', handle(posts))
apiRouter.get('/posts', handle(posts))
apiRouter.post('/posts', handle(posts))
apiRouter.get('/posts/mentions', handle(posts))
apiRouter.get('/posts/media/:fileId', handle(posts))
apiRouter.get('/posts/saved', handle(social))
apiRouter.get('/posts/:postId', handle(posts))
apiRouter.delete('/posts/:postId', handle(posts))
apiRouter.post('/posts/:postId/attempts', handle(posts))
apiRouter.get('/notifications', handle(posts))
apiRouter.get('/push/config', handle(push))
apiRouter.put('/push/subscription', handle(push))
apiRouter.delete('/push/subscription', handle(push))
apiRouter.post('/notifications/read-all', handle(posts))
apiRouter.post('/notifications/:notificationId/read', handle(posts))

// Post interactions and reports
apiRouter.post('/posts/:postId/like', handle(social))
apiRouter.delete('/posts/:postId/like', handle(social))
apiRouter.post('/posts/:postId/save', handle(social))
apiRouter.delete('/posts/:postId/save', handle(social))
apiRouter.post('/posts/:postId/report', handle(social))
apiRouter.get('/posts/:postId/comments', handle(social))
apiRouter.post('/posts/:postId/comments', handle(social))
apiRouter.get('/comments/:commentId/replies', handle(social))
apiRouter.delete('/comments/:commentId', handle(social))
apiRouter.post('/comments/:commentId/report', handle(social))
apiRouter.post('/comments/:commentId/like', handle(social))
apiRouter.delete('/comments/:commentId/like', handle(social))
apiRouter.get('/admin/reports', handle(social))
apiRouter.patch('/admin/reports/:reportId', handle(social))
apiRouter.get('/admin/users', handle(admin))
apiRouter.get('/admin/security-settings', handle(admin))
apiRouter.patch('/admin/security-settings', handle(admin))
apiRouter.patch('/admin/users/:userId/student-group', handle(admin))
apiRouter.patch('/admin/users/:userId/lecturer-department', handle(admin))
apiRouter.patch('/admin/users/:userId/account', handle(admin))
apiRouter.get('/admin/academic-data', handle(admin))
apiRouter.post('/admin/departments', handle(admin))
apiRouter.delete('/admin/departments/:departmentId', handle(admin))
apiRouter.post('/admin/subjects', handle(admin))
apiRouter.delete('/admin/subjects/:subjectId', handle(admin))
apiRouter.post('/admin/groups', handle(admin))
apiRouter.delete('/admin/groups/:groupId', handle(admin))
apiRouter.post('/admin/teaching-assignments', handle(admin))
apiRouter.delete('/admin/teaching-assignments/:assignmentId', handle(admin))

// Lecturer resources and viewers
apiRouter.get('/lecturer/assignments', handle(resources))
apiRouter.put('/lecturer/assignments/:assignmentId/code', handle(resources))
apiRouter.get('/lecturer/viewers', handle(resources))
apiRouter.post('/lecturer/viewers', handle(resources))
apiRouter.delete('/lecturer/viewers/:viewerId', handle(resources))
apiRouter.get('/lecturer/resource-requests', handle(resources))
apiRouter.patch('/lecturer/resource-requests/:requestId', handle(resources))
apiRouter.get('/lecturer/students', handle(resources))
apiRouter.get('/student/resource-assignments', handle(resources))
apiRouter.post('/student/resource-assignments/:assignmentId/code', handle(resources))
apiRouter.post('/student/resource-assignments/:assignmentId/requests', handle(resources))
apiRouter.delete('/student/resource-requests/:requestId', handle(resources))
apiRouter.get('/resources', handle(resources))
apiRouter.post('/resources', handle(resources))
apiRouter.patch('/resources/:resourceId', handle(resources))
apiRouter.delete('/resources/:resourceId', handle(resources))
apiRouter.get('/resources/files/:fileId', handle(resources))

// Connections and chats
apiRouter.get('/people/recommendations', handle(connections))
apiRouter.get('/people/search', handle(connections))
apiRouter.get('/connections/overview', handle(connections))
apiRouter.get('/connections/profile/:userId', handle(connections))
apiRouter.get('/connections/profile/:userId/activity', handle(connections))
apiRouter.post('/connections/requests', handle(connections))
apiRouter.delete('/connections/requests/:connectionId', handle(connections))
apiRouter.post('/connections/:connectionId/accept', handle(connections))
apiRouter.delete('/connections/users/:userId', handle(connections))
apiRouter.get('/share/contacts', handle(connections))
apiRouter.post('/posts/:postId/share', handle(connections))
apiRouter.get('/chats', handle(connections))
apiRouter.post('/chats/receipts', handle(connections))
apiRouter.patch('/chats/:chatId/preferences', handle(connections))
apiRouter.get('/chats/presence', handle(connections))
apiRouter.get('/chats/search', handle(connections))
apiRouter.post('/chats/private', handle(connections))
apiRouter.post('/chats/groups', handle(connections))
apiRouter.post('/chats/:chatId/leave', handle(connections))
apiRouter.delete('/chats/:chatId/group', handle(connections))
apiRouter.post('/chats/:chatId/members', handle(connections))
apiRouter.delete('/chats/:chatId/members/:userId', handle(connections))
apiRouter.delete('/chats/:chatId', handle(connections))
apiRouter.post('/chats/:chatId/restore', handle(connections))
apiRouter.post('/chats/:chatId/messages', handle(connections))
apiRouter.get('/chats/files/:messageId', handle(connections))
apiRouter.put('/chats/:chatId/messages/:messageId/reaction', handle(connections))
apiRouter.delete('/chats/:chatId/messages/:messageId/reaction', handle(connections))
apiRouter.post('/chats/:chatId/calls', handle(connections))
