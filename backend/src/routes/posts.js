import { httpError as bad, readJson, sendJson as reply } from '../http/json.js'
import { box } from '../db/box.js'
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pool } from '../db/pool.js'
import { currentUser } from '../services/current-user.js'
const mediaDirectory = fileURLToPath(new URL('../../uploads/posts/', import.meta.url))
const mediaTypes = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'video/mp4',
  'video/webm',
  'video/ogg',
  'video/quicktime',
])
const mentionPattern = /@([a-zA-Z0-9._%+-]+@polytechnic\.am)\b/gi
const mentionEmails = (content) => [
  ...new Set(
    [...String(content || '').matchAll(mentionPattern)].map((match) => match[1].toLowerCase()),
  ),
]
function mediaFiles(input) {
  if (!Array.isArray(input) || input.length > 8) throw bad('Attach at most 8 files.')
  return input.map((item) => {
    const match =
      typeof item?.dataUrl === 'string' &&
      /^data:([^;,]+);base64,([a-zA-Z0-9+/=]+)$/.exec(item.dataUrl)
    if (!match || !mediaTypes.has(match[1])) throw bad('Attach a supported image or video.')
    const data = Buffer.from(match[2], 'base64')
    if (!data.length || data.length > 25 * 1024 * 1024)
      throw bad('Each file must be 25 MB or smaller.')
    return {
      data,
      type: match[1],
    }
  })
}
function quizQuestions(input) {
  if (!Array.isArray(input) || input.length < 1 || input.length > 30)
    throw bad('Add 1 to 30 questions.')
  return input.map((question) => {
    const prompt = typeof question?.prompt === 'string' ? question.prompt.trim() : ''
    if (
      !prompt ||
      prompt.length > 1000 ||
      !Array.isArray(question.options) ||
      question.options.length < 2 ||
      question.options.length > 10
    )
      throw bad('Each question needs text and 2 to 10 options.')
    const options = question.options.map((option) => ({
      label: typeof option?.label === 'string' ? option.label.trim() : '',
      correct: option?.isCorrect === true,
    }))
    if (options.some((option) => !option.label || option.label.length > 500))
      throw bad('Every option needs text.')
    const correctCount = options.filter((option) => option.correct).length
    const multiple = question.isMultiple === true
    if (!correctCount || (!multiple && correctCount !== 1))
      throw bad('Mark a correct answer for every question.')
    return {
      prompt,
      multiple,
      options,
    }
  })
}
export async function listPosts(userId, postId = null, savedOnly = false, activityUserId = null) {
  const result = await box.run('posts/list-visible', [userId, postId, savedOnly, activityUserId])
  if (!result.rowCount) return []
  const ids = result.rows.map((row) => row.post_id)
  const [files, questions, options, attempts, participantCounts, groups, mentionedUsers] =
    await Promise.all([
      box.run('posts/list-attachments', [ids]),
      box.run('posts/list-quiz-questions', [ids]),
      box.run('posts/list-quiz-options', [ids]),
      box.run('posts/list-my-attempts', [ids, userId]),
      box.run('posts/count-quiz-attempts', [ids]),
      box.run('posts/list-target-groups', [ids]),
      box.run('posts/list-mentioned-users', [
        [...new Set(result.rows.flatMap((row) => mentionEmails(row.content)))],
      ]),
    ])
  return result.rows.map((row) => {
    const attachments = files.rows
      .filter((file) => file.post_id === row.post_id)
      .map((file) => ({
        url: file.file_url,
        type: file.file_type,
      }))
    const attempt = attempts.rows.find((item) => item.post_id === row.post_id)
    const canReviewAnswers = row.author_user_id === userId || Boolean(attempt)
    return {
      id: row.post_id,
      authorId: row.author_user_id,
      author: `${row.first_name || ''} ${row.last_name || ''}`.trim() || 'NPUAverse user',
      authorAvatar: row.avatar_url || '/assets/images/student.png',
      content: row.post_type === 'media' ? 'image' : row.post_type,
      text: row.content || '',
      mentions: mentionedUsers.rows.filter((person) =>
        mentionEmails(row.content).includes(person.email.toLowerCase()),
      ),
      image: attachments.find((file) => file.type.startsWith('image/'))?.url,
      attachments,
      audience:
        row.visibility === 'public'
          ? 'Anyone'
          : groups.rows
              .filter((group) => group.post_id === row.post_id)
              .map((group) => group.name)
              .join(', '),
      likes: row.like_count,
      comments: row.comment_count,
      likedByMe: row.liked_by_me,
      commentedByMe: row.commented_by_me,
      lastInteractionAt: row.last_interaction_at,
      activityAt: row.activity_at,
      savedByMe: row.saved_by_me,
      commentsList: [],
      time: new Date(row.created_at_utc).toLocaleDateString(),
      participantCount:
        participantCounts.rows.find((item) => item.post_id === row.post_id)?.participantCount || 0,
      questions: questions.rows
        .filter((question) => question.post_id === row.post_id)
        .map((question) => ({
          id: question.question_id,
          prompt: question.prompt,
          isMultiple: question.is_multiple,
          options: options.rows
            .filter((option) => option.question_id === question.question_id)
            .map((option) => ({
              id: option.option_id,
              label: option.label,
              ...(canReviewAnswers ? { isCorrect: option.is_correct } : {}),
            })),
        })),
      myAttempt: attempt
        ? {
            score: attempt.score,
            totalQuestions: attempt.total_questions,
            answers: attempt.answers,
          }
        : null,
    }
  })
}
export async function posts(request, response, path) {
  const user = await currentUser(request)
  if (!user)
    return reply(response, 401, {
      error: 'Sign in to continue.',
    })
  const userId = user.user_id
  if (request.method === 'GET' && path === '/api/academic-groups') {
    if (!user.roles.includes('lecturer'))
      return reply(response, 200, {
        groups: [],
      })
    const result = await box.run('posts/list-academic-groups', [userId])
    return reply(response, 200, {
      groups: result.rows,
    })
  }
  if (request.method === 'GET' && path === '/api/posts')
    return reply(response, 200, {
      posts: await listPosts(userId),
    })
  if (request.method === 'GET' && path === '/api/posts/mentions') {
    const query = new URL(request.url, 'http://localhost').searchParams.get('q')?.trim() || ''
    if (query.length < 2 || query.length > 80) return reply(response, 200, { people: [] })
    const result = await box.run('posts/search-mention-users', [userId, query])
    return reply(response, 200, { people: result.rows })
  }
  const single = /^\/api\/posts\/(\d+)$/.exec(path)
  if (request.method === 'GET' && single) {
    const found = await listPosts(userId, Number(single[1]))
    return found.length
      ? reply(response, 200, {
          post: found[0],
        })
      : reply(response, 404, {
          error: 'Post not found.',
        })
  }
  if (request.method === 'DELETE' && single) {
    const result = await box.run('posts/soft-delete-own-post', [Number(single[1]), userId])
    return result.rowCount
      ? reply(response, 200, {
          ok: true,
        })
      : reply(response, 404, {
          error: 'Post not found.',
        })
  }
  const media = /^\/api\/posts\/media\/([a-f0-9-]{36})$/.exec(path)
  if (request.method === 'GET' && media) {
    const found = await box.run('posts/get-media-type', [userId, path])
    if (!found.rowCount)
      return reply(response, 404, {
        error: 'Media not found.',
      })
    try {
      const data = await readFile(join(mediaDirectory, media[1]))
      response.writeHead(200, {
        'Content-Type': found.rows[0].file_type,
        'Content-Length': data.length,
        'Cache-Control': 'private, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
      })
      return response.end(data)
    } catch {
      return reply(response, 404, {
        error: 'Media not found.',
      })
    }
  }
  if (request.method === 'POST' && path === '/api/posts') {
    const input = await readJson(request, 100 * 1024 * 1024, 'The post exceeds 100 MB.')
    const type = input.type
    const content = typeof input.text === 'string' ? input.text.trim() : ''
    if (!['text', 'media', 'quiz', 'announcement'].includes(type) || content.length > 10000)
      throw bad('Invalid post content.')
    const attachments = type === 'quiz' ? [] : mediaFiles(input.media || [])
    const questions = type === 'quiz' ? quizQuestions(input.questions) : []
    if (type === 'media' && !attachments.length) throw bad('Add an image or video.')
    if ((type === 'text' || type === 'announcement') && !content && !attachments.length)
      throw bad('Write something or attach media.')
    if (type === 'text' && attachments.length) throw bad('Use a media post for attachments.')
    const groupIds = input.groupIds || []
    if (
      !Array.isArray(groupIds) ||
      groupIds.length > 50 ||
      groupIds.some((id) => !Number.isInteger(id) || id < 1) ||
      new Set(groupIds).size !== groupIds.length
    )
      throw bad('Choose valid groups.')
    if (groupIds.length && (type !== 'announcement' || !user.roles.includes('lecturer')))
      throw bad('Only lecturers can target announcement groups.', 403)
    const client = await pool.connect()
    const written = []
    try {
      await client.query('BEGIN')
      if (groupIds.length) {
        const available = await box.run('posts/validate-target-groups', [groupIds, userId], client)
        if (available.rowCount !== groupIds.length)
          throw bad('You can only target groups you teach.', 403)
      }
      const created = await box.run(
        'posts/create-post',
        [userId, type, content || null, groupIds[0] || null, groupIds.length ? 'group' : 'public'],
        client,
      )
      const postId = created.rows[0].post_id
      for (const groupId of groupIds)
        await box.run('posts/add-target-group', [postId, groupId], client)
      if (attachments.length)
        await mkdir(mediaDirectory, {
          recursive: true,
        })
      for (const file of attachments) {
        const name = randomUUID()
        await writeFile(join(mediaDirectory, name), file.data, {
          flag: 'wx',
        })
        written.push(name)
        await box.run(
          'posts/add-attachment',
          [postId, `/api/posts/media/${name}`, file.type],
          client,
        )
      }
      for (const [position, question] of questions.entries()) {
        const saved = await box.run(
          'posts/create-quiz-question',
          [postId, position, question.prompt, question.multiple],
          client,
        )
        for (const [index, option] of question.options.entries())
          await box.run(
            'posts/create-quiz-option',
            [saved.rows[0].question_id, index, option.label, option.correct],
            client,
          )
      }
      if (type === 'announcement')
        await box.run(
          'posts/notify-announcement',
          [
            userId,
            `${user.first_name || ''} ${user.last_name || ''} posted an announcement`.trim(),
            postId,
            groupIds,
          ],
          client,
        )
      const mentionedEmails = mentionEmails(content)
      if (mentionedEmails.length) {
        await box.run(
          'posts/notify-mentions',
          [
            mentionedEmails,
            userId,
            `${user.first_name || ''} ${user.last_name || ''} mentioned you in a post`.trim(),
            postId,
            groupIds.length ? 'group' : 'public',
          ],
          client,
        )
      }
      await client.query('COMMIT')
      const found = await listPosts(userId, postId)
      return reply(response, 201, {
        post: found[0],
      })
    } catch (error) {
      await client.query('ROLLBACK')
      await Promise.all(written.map((name) => unlink(join(mediaDirectory, name)).catch(() => {})))
      throw error
    } finally {
      client.release()
    }
  }
  const attempt = /^\/api\/posts\/(\d+)\/attempts$/.exec(path)
  if (request.method === 'POST' && attempt) {
    const postId = Number(attempt[1])
    const post = (await listPosts(userId, postId))[0]
    if (!post || post.content !== 'quiz')
      return reply(response, 404, {
        error: 'Quiz not found.',
      })
    if (post.authorId === userId)
      return reply(response, 403, {
        error: 'You cannot take your own quiz.',
      })
    const input = await readJson(request)
    if (!input.answers || typeof input.answers !== 'object' || Array.isArray(input.answers))
      throw bad('Answer every question.')
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      if ((await box.run('posts/find-quiz-attempt', [postId, userId], client)).rowCount)
        throw bad('You already submitted this quiz.', 409)
      const answers = {}
      let score = 0
      for (const question of post.questions) {
        const selected = input.answers[question.id]
        if (
          !Array.isArray(selected) ||
          !selected.length ||
          !selected.every(Number.isInteger) ||
          new Set(selected).size !== selected.length ||
          (!question.isMultiple && selected.length !== 1)
        )
          throw bad('Answer every question before submitting.')
        const valid = new Set(question.options.map((option) => option.id))
        if (selected.some((id) => !valid.has(id))) throw bad('An answer option is invalid.')
        const correct = await box.run('posts/list-correct-options', [question.id], client)
        const expected = correct.rows.map((row) => row.option_id)
        if (selected.length === expected.length && selected.every((id) => expected.includes(id)))
          score++
        answers[question.id] = selected
      }
      if (Object.keys(input.answers).length !== post.questions.length)
        throw bad('An answer question is invalid.')
      await box.run(
        'posts/create-quiz-attempt',
        [postId, userId, JSON.stringify(answers), score, post.questions.length],
        client,
      )
      await client.query('COMMIT')
      const updatedPost = (await listPosts(userId, postId))[0]
      return reply(response, 201, {
        result: {
          score,
          totalQuestions: post.questions.length,
        },
        post: updatedPost,
      })
    } catch (error) {
      await client.query('ROLLBACK')
      if (error.code === '23505')
        return reply(response, 409, {
          error: 'You already submitted this quiz.',
        })
      throw error
    } finally {
      client.release()
    }
  }
  if (request.method === 'GET' && path === '/api/notifications') {
    const [result, unread] = await Promise.all([
      box.run('posts/list-notifications', [userId]),
      box.run('posts/count-unread-notifications', [userId]),
    ])
    return reply(response, 200, {
      notifications: result.rows,
      unreadCount: unread.rows[0].unread_count,
    })
  }
  if (request.method === 'POST' && path === '/api/notifications/read-all') {
    await box.run('posts/mark-all-notifications-read', [userId])
    return reply(response, 200, { ok: true, unreadCount: 0 })
  }
  const notification = /^\/api\/notifications\/(\d+)\/read$/.exec(path)
  if (request.method === 'POST' && notification) {
    const result = await box.run('posts/mark-notification-read', [Number(notification[1]), userId])
    const unread = result.rowCount
      ? await box.run('posts/count-unread-notifications', [userId])
      : null
    return result.rowCount
      ? reply(response, 200, {
          ok: true,
          notification: result.rows[0],
          unreadCount: unread.rows[0].unread_count,
        })
      : reply(response, 404, {
          error: 'Notification not found.',
        })
  }
}
