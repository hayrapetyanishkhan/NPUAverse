import { httpError as error, readJson, sendJson as send } from '../http/json.js'
import { box } from '../db/box.js'
import { pool } from '../db/pool.js'
import { currentUser } from '../services/current-user.js'
import { listPosts } from './posts.js'
async function visiblePost(userId, postId) {
  const found = await listPosts(userId, postId)
  if (!found.length) throw error('Post not found.', 404)
  return found[0]
}
async function commentRow(commentId, userId) {
  const result = await box.run('social/get-comment', [commentId, userId])
  return result.rows[0] || null
}
async function commentList(postId, parentId, userId, offset, limit) {
  const result = await box.run('social/list-comment-ids', [postId, parentId, limit + 1, offset])
  return {
    comments: await Promise.all(
      result.rows.slice(0, limit).map((row) => commentRow(row.comment_id, userId)),
    ),
    hasMore: result.rowCount > limit,
  }
}
const reportReasons = {
  spam: 'Spam or misleading content',
  harassment: 'Harassment or bullying',
  hate: 'Hate speech or discrimination',
  inappropriate: 'Inappropriate or offensive content',
  false_information: 'False or misleading information',
  impersonation: 'Impersonation or fake account',
  privacy: 'Privacy violation',
  other: 'Other',
}
async function reportPost(request, response, userId, postId) {
  await visiblePost(userId, postId)
  const { reason, description } = await readJson(request)
  const details = typeof description === 'string' ? description.trim() : ''
  if (!reportReasons[reason] || details.length > 2000 || (reason === 'other' && !details))
    throw error('Choose a reason and explain Other reports.')
  const saved = await box.run('social/create-report', [
    userId,
    postId,
    reportReasons[reason],
    details || null,
  ])
  return send(response, 201, {
    id: saved.rows[0].report_id,
    message: 'Report submitted. Thank you for helping keep NPUAverse safe.',
  })
}
async function reportComment(request, response, userId, commentId) {
  const comment = await commentRow(commentId, userId)
  if (!comment || comment.isDeleted) throw error('Comment not found.', 404)
  await visiblePost(userId, comment.postId)
  if (comment.authorId === userId) throw error('You cannot report your own comment.', 403)

  const { reason, description } = await readJson(request)
  const details = typeof description === 'string' ? description.trim() : ''
  if (!reportReasons[reason] || details.length > 2000 || (reason === 'other' && !details))
    throw error('Choose a reason and explain Other reports.')

  const saved = await box.run('social/create-comment-report', [
    userId,
    commentId,
    reportReasons[reason],
    details || null,
  ])
  if (!saved.rowCount) throw error('You already reported this comment.', 409)
  return send(response, 201, {
    id: saved.rows[0].report_id,
    message: 'Report submitted. Thank you for helping keep NPUAverse safe.',
  })
}
async function adminReports(response, user) {
  if (!user.roles.includes('admin'))
    return send(response, 403, {
      error: 'Administrator access required.',
    })
  const result = await box.run('social/list-admin-reports')
  return send(response, 200, {
    reports: result.rows,
  })
}
export async function social(request, response, path) {
  const user = await currentUser(request)
  if (!user)
    return send(response, 401, {
      error: 'Sign in to continue.',
    })
  const userId = user.user_id
  const url = new URL(request.url, 'http://localhost')
  if (request.method === 'GET' && path === '/api/posts/saved')
    return send(response, 200, {
      posts: await listPosts(userId, null, true),
    })
  if (request.method === 'GET' && path === '/api/admin/reports') return adminReports(response, user)
  const adminReport = /^\/api\/admin\/reports\/(\d+)$/.exec(path)
  if (request.method === 'PATCH' && adminReport) {
    if (!user.roles.includes('admin'))
      return send(response, 403, {
        error: 'Administrator access required.',
      })
    const { action } = await readJson(request)
    if (!['dismiss', 'remove'].includes(action)) throw error('Choose a valid report action.')
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const report = await box.run(
        'social/lock-pending-report',
        [Number(adminReport[1]), 'pending'],
        client,
      )
      if (!report.rowCount) throw error('Pending report not found.', 404)
      if (action === 'remove' && report.rows[0].post_id)
        await box.run('social/soft-delete-post', [report.rows[0].post_id], client)
      if (action === 'remove' && report.rows[0].comment_id)
        await box.run('social/soft-delete-comment-moderated', [report.rows[0].comment_id], client)
      const status = action === 'dismiss' ? 'rejected' : 'resolved'
      await box.run('social/update-report', [status, userId, Number(adminReport[1])], client)
      await client.query('COMMIT')
      return send(response, 200, {
        status,
      })
    } catch (cause) {
      await client.query('ROLLBACK')
      throw cause
    } finally {
      client.release()
    }
  }
  const likePost = /^\/api\/posts\/(\d+)\/like$/.exec(path)
  if (likePost && ['POST', 'DELETE'].includes(request.method)) {
    const postId = Number(likePost[1])
    await visiblePost(userId, postId)
    if (request.method === 'POST') await box.run('social/add-post-like', [postId, userId])
    else await box.run('social/remove-post-like', [postId, userId])
    const count = await box.run('social/count-post-likes', [postId])
    return send(response, 200, {
      liked: request.method === 'POST',
      likes: count.rows[0].likes,
    })
  }
  const savePost = /^\/api\/posts\/(\d+)\/save$/.exec(path)
  if (savePost && ['POST', 'DELETE'].includes(request.method)) {
    const postId = Number(savePost[1])
    await visiblePost(userId, postId)
    if (request.method === 'POST') await box.run('social/add-saved-post', [postId, userId])
    else await box.run('social/remove-saved-post', [postId, userId])
    return send(response, 200, {
      saved: request.method === 'POST',
    })
  }
  const report = /^\/api\/posts\/(\d+)\/report$/.exec(path)
  if (request.method === 'POST' && report)
    return reportPost(request, response, userId, Number(report[1]))
  const postComments = /^\/api\/posts\/(\d+)\/comments$/.exec(path)
  if (postComments) {
    const postId = Number(postComments[1])
    await visiblePost(userId, postId)
    if (request.method === 'GET') {
      const offset = Math.max(0, Math.min(10000, Number(url.searchParams.get('offset')) || 0))
      const data = await commentList(postId, null, userId, offset, 5)
      return send(response, 200, data)
    }
    if (request.method === 'POST') {
      const input = await readJson(request)
      const content = typeof input.content === 'string' ? input.content.trim() : ''
      const parentId = input.parentCommentId == null ? null : Number(input.parentCommentId)
      if (
        !content ||
        content.length > 2000 ||
        (parentId !== null && (!Number.isInteger(parentId) || parentId < 1))
      )
        throw error('Write a comment of up to 2,000 characters.')
      if (parentId !== null) {
        const parent = await box.run('social/find-reply-parent', [parentId, postId])
        if (!parent.rowCount) throw error('The comment you are replying to was not found.', 404)
      }
      const saved = await box.run('social/create-comment', [postId, parentId, userId, content])
      return send(response, 201, {
        comment: await commentRow(saved.rows[0].comment_id, userId),
      })
    }
  }
  const replies = /^\/api\/comments\/(\d+)\/replies$/.exec(path)
  if (request.method === 'GET' && replies) {
    const parentId = Number(replies[1])
    const parent = await box.run('social/find-top-level-comment', [parentId])
    if (!parent.rowCount) throw error('Comment not found.', 404)
    await visiblePost(userId, parent.rows[0].post_id)
    const offset = Math.max(0, Math.min(10000, Number(url.searchParams.get('offset')) || 0))
    return send(
      response,
      200,
      await commentList(parent.rows[0].post_id, parentId, userId, offset, 3),
    )
  }
  const commentAction = /^\/api\/comments\/(\d+)$/.exec(path)
  if (request.method === 'DELETE' && commentAction) {
    const commentId = Number(commentAction[1])
    const comment = await box.run('social/find-comment-post', [commentId])
    if (!comment.rowCount) throw error('Comment not found.', 404)
    await visiblePost(userId, comment.rows[0].post_id)
    const deleted = await box.run('social/soft-delete-comment', [commentId, userId])
    if (!deleted.rowCount) throw error('You cannot delete this comment.', 403)
    return send(response, 200, { deleted: true, hasReplies: deleted.rows[0].hasReplies })
  }
  const commentReport = /^\/api\/comments\/(\d+)\/report$/.exec(path)
  if (request.method === 'POST' && commentReport)
    return reportComment(request, response, userId, Number(commentReport[1]))
  const likeComment = /^\/api\/comments\/(\d+)\/like$/.exec(path)
  if (likeComment && ['POST', 'DELETE'].includes(request.method)) {
    const commentId = Number(likeComment[1])
    const comment = await box.run('social/find-comment-post', [commentId])
    if (!comment.rowCount) throw error('Comment not found.', 404)
    await visiblePost(userId, comment.rows[0].post_id)
    if (request.method === 'POST') await box.run('social/add-comment-like', [commentId, userId])
    else await box.run('social/remove-comment-like', [commentId, userId])
    const count = await box.run('social/count-comment-likes', [commentId])
    return send(response, 200, {
      liked: request.method === 'POST',
      likes: count.rows[0].likes,
    })
  }
}
