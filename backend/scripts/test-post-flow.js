import { createHash, randomBytes } from 'node:crypto'
import { Readable } from 'node:stream'
import { unlink } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { pool } from '../src/db/pool.js'
import { posts } from '../src/routes/posts.js'
import { social } from '../src/routes/social.js'
import { connections } from '../src/routes/connections.js'
import { avatars } from '../src/routes/avatars.js'
import { auth } from '../src/routes/auth.js'
import { profile } from '../src/routes/profile.js'

const suffix = randomBytes(5).toString('hex')
const ids = { users: [], posts: [], groups: [], media: [], reports: [], chats: [], avatar: null }
const assert = (condition, message) => {
  if (!condition) throw new Error(message)
}

async function call(path, user, body, method) {
  const request = Readable.from(body ? [Buffer.from(JSON.stringify(body))] : [])
  request.method = method || (body ? 'POST' : 'GET')
  request.url = path
  request.headers = { cookie: `npuaverse_session=${user.token}` }
  const response = {
    writableEnded: false,
    writeHead(status, headers) {
      this.status = status
      this.headers = headers
    },
    end(data) {
      this.writableEnded = true
      this.data = Buffer.isBuffer(data) ? data : data ? JSON.parse(data) : null
    },
  }
  const pathname = path.split('?')[0]
  const handler =
    pathname === '/api/me/avatar' || pathname.startsWith('/api/avatars/')
      ? avatars
      : pathname.startsWith('/api/auth/')
        ? auth
        : pathname.startsWith('/api/me/')
          ? profile
          : pathname === '/api/posts/saved' ||
              pathname.startsWith('/api/comments/') ||
              pathname.startsWith('/api/admin/reports') ||
              /^\/api\/posts\/\d+\/(like|save|comments|report)$/.test(pathname)
            ? social
            : pathname.startsWith('/api/people/') ||
                pathname.startsWith('/api/connections/') ||
                pathname.startsWith('/api/share/') ||
                pathname.startsWith('/api/chats') ||
                /^\/api\/posts\/\d+\/share$/.test(pathname)
              ? connections
              : posts
  try {
    await handler(request, response, pathname)
  } catch (error) {
    if (error.status) {
      response.status = error.status
      response.data = { error: error.message }
    } else throw error
  }
  return response
}

async function makeUser(role, firstName) {
  const row = (
    await pool.query(
      `INSERT INTO users (email, password_hash, first_name, last_name, is_verified)
    VALUES ($1, 'test-only', $2, 'Posttest', true) RETURNING user_id`,
      [`post-test-${suffix}-${firstName}@polytechnic.am`, firstName],
    )
  ).rows[0]
  ids.users.push(row.user_id)
  await pool.query(
    'INSERT INTO user_roles (user_id, role_id) SELECT $1, role_id FROM roles WHERE name = $2',
    [row.user_id, role],
  )
  if (role === 'admin') {
    await pool.query('INSERT INTO admin_email_allowlist(email) VALUES ($1)', [
      `post-test-${suffix}-${firstName}@polytechnic.am`.toLowerCase(),
    ])
  }
  const token = randomBytes(32).toString('base64url')
  await pool.query(
    `INSERT INTO user_sessions (user_id, token_hash, expires_at_utc)
    VALUES ($1, $2, CURRENT_TIMESTAMP + interval '1 day')`,
    [row.user_id, createHash('sha256').update(token).digest('hex')],
  )
  return { id: row.user_id, token }
}

try {
  const lecturer = await makeUser('lecturer', 'Lecturer')
  const student = await makeUser('student', 'Student')
  const outsider = await makeUser('student', 'Outsider')
  const admin = await makeUser('admin', 'Admin')
  const avatar = await call(
    '/api/me/avatar',
    lecturer,
    {
      dataUrl:
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL/nwAAAABJRU5ErkJggg==',
    },
    'PUT',
  )
  assert(avatar.status === 200, 'Profile picture upload failed')
  assert(
    (await call('/api/auth/me', lecturer)).data.user.avatarUrl === avatar.data.avatarUrl,
    'Signed-in account did not return its saved profile picture',
  )
  ids.avatar = fileURLToPath(
    new URL(`../uploads/avatars/${avatar.data.avatarUrl.split('/').at(-1)}`, import.meta.url),
  )
  assert(
    (await call(avatar.data.avatarUrl, lecturer)).status === 200,
    'Uploaded profile picture could not be loaded',
  )
  assert(
    (await call(`/api/connections/profile/${admin.id}`, student)).status === 404,
    'Admin-only profile is visible publicly',
  )
  assert(
    !(await call('/api/posts/mentions?q=Admin', student)).data.people.some(
      (person) => person.id === admin.id,
    ),
    'Admin-only account appeared in mention search',
  )
  await pool.query(
    'INSERT INTO user_roles (user_id, role_id) SELECT $1, role_id FROM roles WHERE name = $2',
    [admin.id, 'student'],
  )
  assert(
    (await call(`/api/connections/profile/${admin.id}`, student)).status === 200,
    'Academic profile disappeared when the user also has an admin role',
  )
  await pool.query(
    'DELETE FROM user_roles WHERE user_id = $1 AND role_id = (SELECT role_id FROM roles WHERE name = $2)',
    [admin.id, 'student'],
  )
  const department = (
    await pool.query('INSERT INTO departments (name) VALUES ($1) RETURNING department_id', [
      `Post test ${suffix}`,
    ])
  ).rows[0].department_id
  ids.department = department
  for (const name of [`QA${suffix}A`, `QA${suffix}B`])
    ids.groups.push(
      (
        await pool.query(
          'INSERT INTO academic_groups (name, department_id) VALUES ($1,$2) RETURNING group_id',
          [name, department],
        )
      ).rows[0].group_id,
    )
  await pool.query(
    'UPDATE lecturers SET employee_number = $2, department_id = $3 WHERE user_id = $1',
    [lecturer.id, `E${suffix}`, department],
  )
  await pool.query('UPDATE students SET student_number = $2, group_id = $3 WHERE user_id = $1', [
    student.id,
    `S${suffix}a`,
    ids.groups[0],
  ])
  await pool.query('UPDATE students SET student_number = $2, group_id = $3 WHERE user_id = $1', [
    outsider.id,
    `S${suffix}b`,
    ids.groups[1],
  ])
  ids.subject = (
    await pool.query('INSERT INTO subjects (name) VALUES ($1) RETURNING subject_id', [
      `Post subject ${suffix}`,
    ])
  ).rows[0].subject_id
  await pool.query(
    'INSERT INTO group_subjects (group_id, subject_id, lecturer_user_id) VALUES ($1,$2,$3)',
    [ids.groups[0], ids.subject, lecturer.id],
  )
  const subjectChat = (await call('/api/chats', student)).data.chats.find(
    (chat) => chat.subjectChat,
  )
  assert(
    subjectChat?.isGroup &&
      subjectChat.members.some((member) => member.id === student.id) &&
      subjectChat.members.some((member) => member.id === lecturer.id) &&
      !subjectChat.members.some((member) => member.id === outsider.id),
    'Academic subject chat was not created with its lecturer and group students',
  )
  assert(
    (
      await call(`/api/chats/${subjectChat.serverId}/members`, lecturer, {
        userId: outsider.id,
      })
    ).status === 403,
    'Academic subject chat accepted manual membership changes',
  )

  const groups = await call('/api/academic-groups', lecturer)
  assert(
    groups.status === 200 &&
      groups.data.groups.some((group) => group.id === ids.groups[0]) &&
      !groups.data.groups.some((group) => group.id === ids.groups[1]),
    'Lecturer group access was not scoped to assigned groups',
  )
  const unassignedGroup = await call('/api/posts', lecturer, {
    type: 'announcement',
    text: 'Wrong group',
    groupIds: [ids.groups[1]],
  })
  assert(unassignedGroup.status === 403, 'Lecturer could target an unassigned group')
  const announcement = await call('/api/posts', lecturer, {
    type: 'announcement',
    text: 'Group update',
    groupIds: [ids.groups[0]],
  })
  assert(
    announcement.status === 201,
    `Announcement did not publish: ${announcement.status} ${announcement.data?.error || ''}`,
  )
  assert(
    announcement.data.post.authorAvatar === avatar.data.avatarUrl &&
      (await call(`/api/connections/profile/${lecturer.id}`, student)).data.profile.avatar ===
        avatar.data.avatarUrl,
    'Post and profile pictures do not match',
  )
  ids.posts.push(announcement.data.post.id)
  assert(
    (await call('/api/posts', student)).data.posts.some(
      (post) => post.id === announcement.data.post.id,
    ),
    'Target student cannot see announcement',
  )
  assert(
    !(await call('/api/posts', outsider)).data.posts.some(
      (post) => post.id === announcement.data.post.id,
    ),
    'Other group can see announcement',
  )
  const notifications = await call('/api/notifications', student)
  assert(
    notifications.data.notifications.some((item) => item.postId === announcement.data.post.id),
    'Target student was not notified',
  )
  const announcementNotice = notifications.data.notifications.find(
    (item) => item.postId === announcement.data.post.id,
  )
  assert(notifications.data.unreadCount > 0, 'Unread notification count was not returned')
  const readNotice = await call(`/api/notifications/${announcementNotice.id}/read`, student, {})
  assert(
    readNotice.data.unreadCount === notifications.data.unreadCount - 1,
    'Unread notification count did not update after opening a notification',
  )
  const readAll = await call('/api/notifications/read-all', student, {}, 'POST')
  assert(
    readAll.status === 200 &&
      readAll.data.unreadCount === 0 &&
      (await call('/api/notifications', student)).data.unreadCount === 0,
    'Opening notifications did not clear the unread count',
  )
  assert(
    !(await call('/api/notifications', outsider)).data.notifications.some(
      (item) => item.postId === announcement.data.post.id,
    ),
    'Other group was notified',
  )
  await pool.query(
    'INSERT INTO group_subjects (group_id, subject_id, lecturer_user_id) VALUES ($1,$2,$3)',
    [ids.groups[1], ids.subject, lecturer.id],
  )
  const bothGroups = await call('/api/posts', lecturer, {
    type: 'announcement',
    text: 'All groups update',
    groupIds: ids.groups,
  })
  assert(bothGroups.status === 201, 'Multi-group announcement did not publish')
  ids.posts.push(bothGroups.data.post.id)
  assert(
    (await call('/api/posts', outsider)).data.posts.some(
      (post) => post.id === bothGroups.data.post.id,
    ),
    'Second target group cannot see announcement',
  )
  assert(
    (await call('/api/notifications', outsider)).data.notifications.some(
      (item) => item.postId === bothGroups.data.post.id,
    ),
    'Second target group was not notified',
  )
  const studentAnnouncement = await call('/api/posts', student, {
    type: 'announcement',
    text: 'Student update',
  })
  assert(studentAnnouncement.status === 201, 'Student announcement did not publish')
  ids.posts.push(studentAnnouncement.data.post.id)
  assert(
    (await call('/api/notifications', outsider)).data.notifications.some(
      (item) => item.postId === studentAnnouncement.data.post.id,
    ),
    'Public student announcement did not notify other users',
  )

  const mentionEmail = `post-test-${suffix}-Student@polytechnic.am`
  const candidates = await call('/api/posts/mentions?q=Student', lecturer)
  assert(
    candidates.status === 200 && candidates.data.people.some((person) => person.id === student.id),
    'Mention search did not find the student',
  )
  const mentionPost = await call('/api/posts', lecturer, {
    type: 'text',
    text: `Hello @${mentionEmail}`,
  })
  assert(mentionPost.status === 201, 'Text-only mention post did not publish')
  ids.posts.push(mentionPost.data.post.id)
  assert(
    mentionPost.data.post.mentions.some((person) => person.id === student.id) &&
      (await call('/api/notifications', student)).data.notifications.some(
        (item) => item.type === 'mention' && item.postId === mentionPost.data.post.id,
      ),
    'Mention was not linked to the student or did not notify them',
  )

  const quiz = await call('/api/posts', lecturer, {
    type: 'quiz',
    text: '',
    questions: [
      {
        prompt: 'One?',
        isMultiple: false,
        options: [
          { label: 'A', isCorrect: true },
          { label: 'B', isCorrect: false },
        ],
      },
      {
        prompt: 'Many?',
        isMultiple: true,
        options: [
          { label: 'A', isCorrect: true },
          { label: 'B', isCorrect: true },
          { label: 'C', isCorrect: false },
        ],
      },
    ],
  })
  assert(quiz.status === 201 && quiz.data.post.questions.length === 2, 'Quiz did not publish')
  ids.posts.push(quiz.data.post.id)
  assert(
    quiz.data.post.questions[0].options[0].isCorrect === true &&
      quiz.data.post.participantCount === 0,
    'Quiz author could not review questions and participant count',
  )
  const unsubmittedQuiz = await call(`/api/posts/${quiz.data.post.id}`, student)
  assert(
    !JSON.stringify(unsubmittedQuiz.data.post.questions).includes('isCorrect'),
    'Answer key leaked to quiz taker before submission',
  )
  const [first, second] = quiz.data.post.questions
  const answers = {
    [first.id]: [first.options[0].id],
    [second.id]: [second.options[0].id, second.options[1].id],
  }
  const result = await call(`/api/posts/${quiz.data.post.id}/attempts`, student, { answers })
  assert(result.status === 201 && result.data.result.score === 2, 'Quiz scoring failed')
  assert(
    result.data.post.participantCount === 1 &&
      result.data.post.myAttempt.answers[first.id][0] === first.options[0].id &&
      result.data.post.questions[0].options[0].isCorrect === true,
    'Quiz feedback or participant count was not returned after submission',
  )
  const again = await call(`/api/posts/${quiz.data.post.id}/attempts`, student, { answers })
  assert(again.status === 409, 'Second quiz attempt was accepted')
  const ownResult = await call(`/api/posts/${quiz.data.post.id}`, student)
  assert(ownResult.data.post.myAttempt.score === 2, 'Quiz result was not stored')
  const wrongAnswers = {
    [first.id]: [first.options[1].id],
    [second.id]: [second.options[2].id],
  }
  const wrongResult = await call(`/api/posts/${quiz.data.post.id}/attempts`, outsider, {
    answers: wrongAnswers,
  })
  assert(
    wrongResult.data.result.score === 0 &&
      wrongResult.data.post.participantCount === 2 &&
      wrongResult.data.post.questions[0].options[1].isCorrect === false,
    'Incorrect quiz answers were not available for review',
  )
  const media = await call('/api/posts', student, {
    type: 'media',
    text: '',
    media: [
      {
        dataUrl:
          'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aWMcAAAAASUVORK5CYII=',
      },
    ],
  })
  assert(
    media.status === 201 && media.data.post.attachments.length === 1,
    'Media post did not publish',
  )
  ids.posts.push(media.data.post.id)
  const fileUrl = media.data.post.attachments[0].url
  ids.media.push(fileUrl.split('/').at(-1))
  const downloaded = await call(fileUrl, outsider)
  assert(
    downloaded.status === 200 &&
      downloaded.headers['Content-Type'] === 'image/png' &&
      downloaded.data.length > 0,
    'Published media cannot be opened',
  )
  const postId = quiz.data.post.id
  assert(
    (await call(`/api/posts/${postId}/like`, student, {}, 'POST')).data.likes === 1,
    'Post like did not persist',
  )
  assert(
    (await call(`/api/posts/${postId}`, student)).data.post.likedByMe,
    'Feed did not show own like',
  )
  assert(
    (await call(`/api/posts/${postId}/like`, student, null, 'DELETE')).data.likes === 0,
    'Post unlike failed',
  )
  await call(`/api/posts/${postId}/like`, outsider, {}, 'POST')
  const outsiderActivity = await call(`/api/connections/profile/${outsider.id}/activity`, student)
  assert(
    outsiderActivity.status === 200 &&
      outsiderActivity.data.posts.some((post) => post.id === postId) &&
      !outsiderActivity.data.posts.find((post) => post.id === postId).likedByMe,
    'Viewed profile activity used the signed-in user instead of the profile owner',
  )
  assert((await call(`/api/posts/${postId}/save`, student, {}, 'POST')).data.saved, 'Save failed')
  assert(
    (await call('/api/posts/saved', student)).data.posts.some((post) => post.id === postId),
    'Saved post was not listed',
  )
  assert(
    !(await call(`/api/posts/${postId}/save`, student, null, 'DELETE')).data.saved,
    'Unsave failed',
  )
  const comment = await call(`/api/posts/${postId}/comments`, student, {
    content: 'A question about this quiz',
  })
  assert(comment.status === 201, 'Comment failed')
  assert(
    (await call(`/api/posts/${postId}`, student)).data.post.commentedByMe,
    'Commented post did not appear in persistent activity',
  )
  const reply = await call(`/api/posts/${postId}/comments`, outsider, {
    content: 'Here is an answer',
    parentCommentId: comment.data.comment.id,
  })
  assert(
    reply.status === 201 && reply.data.comment.parentId === comment.data.comment.id,
    'Reply failed',
  )
  assert(
    (await call(`/api/comments/${reply.data.comment.id}/like`, student, {}, 'POST')).data.likes ===
      1,
    'Reply like failed',
  )
  assert(
    (await call(`/api/comments/${comment.data.comment.id}/replies`, student)).data.comments
      .length === 1,
    'Replies did not load',
  )
  assert(
    (await call(`/api/posts/${postId}/comments`, student)).data.comments.length === 1,
    'Comments did not load',
  )
  const lecturerComment = await call(`/api/posts/${postId}/comments`, lecturer, {
    content: 'Avatar consistency check',
  })
  assert(
    lecturerComment.data.comment.avatarUrl === avatar.data.avatarUrl,
    'Comment picture does not match the lecturer account',
  )
  assert(
    (await call(`/api/comments/${comment.data.comment.id}`, outsider, null, 'DELETE')).status ===
      403,
    'Another user deleted a comment they do not own',
  )
  const commentReport = await call(`/api/comments/${reply.data.comment.id}/report`, student, {
    reason: 'harassment',
    description: 'Test comment report',
  })
  assert(commentReport.status === 201, 'Comment report failed')
  ids.reports.push(commentReport.data.id)
  assert(
    (await call(`/api/comments/${reply.data.comment.id}/report`, student, { reason: 'spam' }))
      .status === 409,
    'Duplicate pending comment report was accepted',
  )
  assert(
    (await call(`/api/comments/${comment.data.comment.id}/report`, student, { reason: 'spam' }))
      .status === 403,
    'A user reported their own comment',
  )
  assert(
    (await call('/api/admin/reports', admin)).data.reports.some(
      (item) =>
        item.id === commentReport.data.id &&
        item.type === 'comment' &&
        item.contentId === reply.data.comment.id,
    ),
    'Admin could not review a reported comment',
  )
  assert(
    (
      await call(
        `/api/admin/reports/${commentReport.data.id}`,
        admin,
        { action: 'remove' },
        'PATCH',
      )
    ).data.status === 'resolved' &&
      (await call(`/api/comments/${comment.data.comment.id}/replies`, student)).data.comments
        .length === 0,
    'Admin could not remove a reported reply',
  )
  const remainingReply = await call(`/api/posts/${postId}/comments`, outsider, {
    content: 'A reply that remains after its parent is deleted',
    parentCommentId: comment.data.comment.id,
  })
  assert(remainingReply.status === 201, 'Test reply failed')
  const deletedParent = await call(
    `/api/comments/${comment.data.comment.id}`,
    student,
    null,
    'DELETE',
  )
  const visibleParent = (await call(`/api/posts/${postId}/comments`, student)).data.comments.find(
    (item) => item.id === comment.data.comment.id,
  )
  assert(
    deletedParent.status === 200 &&
      deletedParent.data.hasReplies &&
      visibleParent?.isDeleted &&
      visibleParent.authorId === null &&
      visibleParent.content === 'This comment was deleted.',
    'Deleted parent did not preserve its reply without exposing the author',
  )
  assert(
    !(await call(`/api/posts/${postId}`, student)).data.post.commentedByMe,
    'Deleted comment remained in the author activity',
  )
  assert(
    (await call(`/api/comments/${remainingReply.data.comment.id}`, outsider, null, 'DELETE'))
      .status === 200 &&
      !(await call(`/api/posts/${postId}/comments`, student)).data.comments.some(
        (item) => item.id === comment.data.comment.id,
      ),
    'Deleting the last reply did not remove the empty parent tombstone',
  )
  assert(
    (await call(`/api/comments/${lecturerComment.data.comment.id}`, lecturer, null, 'DELETE'))
      .status === 200,
    'Comment author could not delete their comment',
  )
  const moderatedByPostAuthor = await call(`/api/posts/${postId}/comments`, outsider, {
    content: 'Comment removable by the post author',
  })
  assert(
    (await call(`/api/comments/${moderatedByPostAuthor.data.comment.id}`, lecturer, null, 'DELETE'))
      .status === 200,
    'Post author could not remove a comment on their post',
  )
  const report = await call(`/api/posts/${postId}/report`, outsider, {
    reason: 'spam',
    description: 'Test report',
  })
  assert(report.status === 201, 'Report failed')
  ids.reports.push(report.data.id)
  assert(
    (await call('/api/admin/reports', admin)).data.reports.some(
      (item) => item.id === report.data.id,
    ),
    'Admin could not see report',
  )
  assert(
    (await call(`/api/admin/reports/${report.data.id}`, admin, { action: 'dismiss' }, 'PATCH')).data
      .status === 'rejected',
    'Admin report review failed',
  )
  const recommendations = await call('/api/people/recommendations', student)
  assert(
    recommendations.data.people.some((person) => person.id === outsider.id) &&
      recommendations.data.people.some(
        (person) => person.id === lecturer.id && person.avatar === avatar.data.avatarUrl,
      ),
    'Recommendations did not load',
  )
  const peopleSearch = await call('/api/people/search?q=Lecturer', student)
  assert(
    peopleSearch.data.people.some((person) => person.id === lecturer.id) &&
      !peopleSearch.data.people.some((person) => person.id === admin.id),
    'Main search did not return public academic profiles',
  )
  const studentConnectionsBefore = (await call('/api/connections/overview', student)).data
  const outsiderConnectionsBefore = (await call('/api/connections/overview', outsider)).data
  const canceledRequest = await call('/api/connections/requests', student, {
    targetUserId: outsider.id,
  })
  assert(
    (
      await call(
        `/api/connections/requests/${canceledRequest.data.connectionId}`,
        outsider,
        null,
        'DELETE',
      )
    ).status === 404,
    'Recipient could cancel someone else’s connection request',
  )
  assert(
    (
      await call(
        `/api/connections/requests/${canceledRequest.data.connectionId}`,
        student,
        null,
        'DELETE',
      )
    ).data.state === 'connect' &&
      !(await call('/api/connections/overview', outsider)).data.incomingRequests.some(
        (person) => person.id === student.id,
      ),
    'Canceled connection request remained visible',
  )
  const requested = await call('/api/connections/requests', student, { targetUserId: outsider.id })
  assert(
    requested.status === 201 && requested.data.state === 'request_sent',
    'Connection request failed',
  )
  assert(
    (await call('/api/connections/requests', student, { targetUserId: outsider.id })).data.state ===
      'request_sent',
    'Duplicate connection request was created',
  )
  assert(
    (await call('/api/connections/overview', student)).data.connectionCount ===
      studentConnectionsBefore.connectionCount &&
      (await call('/api/connections/overview', outsider)).data.connectionCount ===
        outsiderConnectionsBefore.connectionCount &&
      (await call('/api/connections/overview', outsider)).data.incomingRequests.some(
        (person) => person.id === student.id,
      ),
    'Pending request affected connection counts or was not delivered',
  )
  assert(
    (await call('/api/people/recommendations', outsider)).data.people.find(
      (person) => person.id === student.id,
    ).connectionState === 'accept_request',
    'Accept state not shown',
  )
  assert(
    (await call(`/api/connections/${requested.data.connectionId}/accept`, outsider, {})).data
      .state === 'connected',
    'Accept connection failed',
  )
  assert(
    (await call('/api/people/recommendations', student)).data.people.find(
      (person) => person.id === outsider.id,
    ).connectionState === 'connected',
    'Connected state not shown',
  )
  assert(
    (await call('/api/connections/overview', student)).data.connectionCount ===
      studentConnectionsBefore.connectionCount + 1 &&
      (await call('/api/connections/overview', outsider)).data.connectionCount ===
        outsiderConnectionsBefore.connectionCount + 1 &&
      (await call(`/api/connections/profile/${outsider.id}`, student)).data.profile
        .connectionCount ===
        outsiderConnectionsBefore.connectionCount + 1,
    'Accepted connection was not counted on both profiles',
  )
  const shared = await call(`/api/posts/${postId}/share`, student, { recipientUserId: outsider.id })
  assert(shared.status === 201 && shared.data.chatId, 'Sharing to chat failed')
  ids.chats.push(Number(shared.data.chatId.slice(3)))
  assert(
    (await call('/api/chats', outsider)).data.chats.some(
      (chat) =>
        chat.id === shared.data.chatId &&
        chat.messages.some((message) => message.sharedPost?.id === postId),
    ),
    'Recipient chat did not show shared post',
  )
  const contacts = await call('/api/share/contacts', student)
  assert(
    contacts.data.contacts.some((contact) => contact.id === outsider.id),
    'Connected user was not available for sharing',
  )
  const chatMessage = await call(`/api/chats/${ids.chats[0]}/messages`, student, {
    text: 'Chat test message',
  })
  assert(chatMessage.status === 201, 'Text chat message did not send')
  const videoCall = await call(`/api/chats/${ids.chats[0]}/calls`, student, {
    type: 'video',
    durationSeconds: 75,
  })
  const voiceCall = await call(`/api/chats/${ids.chats[0]}/calls`, outsider, {
    type: 'audio',
    durationSeconds: 0,
  })
  const studentCallChat = (await call('/api/chats', student)).data.chats.find(
    (chat) => chat.id === shared.data.chatId,
  )
  const outsiderCallChat = (await call('/api/chats', outsider)).data.chats.find(
    (chat) => chat.id === shared.data.chatId,
  )
  assert(
    videoCall.status === 201 &&
      voiceCall.status === 201 &&
      studentCallChat.messages.some(
        (message) =>
          message.id === videoCall.data.message.id &&
          message.call?.durationSeconds === 75 &&
          message.sender === 'me',
      ) &&
      outsiderCallChat.messages.some(
        (message) => message.id === videoCall.data.message.id && message.sender === 'them',
      ) &&
      studentCallChat.lastMessage === 'Incoming Voice Call ended · 00:00' &&
      outsiderCallChat.lastMessage === 'Outgoing Voice Call ended · 00:00',
    'Ended voice or video call details were not saved for both chat participants',
  )
  const reactionPath = `/api/chats/${ids.chats[0]}/messages/${chatMessage.data.message.id.slice(11)}/reaction`
  assert(
    (await call(reactionPath, student, { emoji: '❤️' }, 'PUT')).status === 200,
    'Message reaction failed',
  )
  assert(
    (await call(reactionPath, outsider, { emoji: '👍' }, 'PUT')).status === 200,
    'Recipient message reaction failed',
  )
  assert(
    (await call(reactionPath, student, { emoji: '👍' }, 'PUT')).data.reactions.find(
      (reaction) => reaction.emoji === '👍',
    ).count === 2,
    'Changing a reaction created a duplicate instead of replacing it',
  )
  assert(
    (await call('/api/chats', student)).data.chats
      .find((chat) => chat.id === shared.data.chatId)
      .messages.find((message) => message.id === chatMessage.data.message.id).reactions[0].count ===
      2,
    'Message reactions were not visible in chat',
  )
  assert(
    (await call(reactionPath, lecturer, { emoji: '😂' }, 'PUT')).status === 404,
    'Nonparticipant reacted to a private message',
  )
  assert(
    (await call(reactionPath, student, null, 'DELETE')).data.reactions.length === 1,
    'Removing a message reaction failed',
  )
  assert(
    (await call('/api/chats/presence', student)).data.users.find(
      (person) => person.id === outsider.id,
    ).online === false,
    'Inactive user appeared online',
  )
  await call('/api/me/presence', outsider, {})
  assert(
    (await call('/api/chats/presence', student)).data.users.find(
      (person) => person.id === outsider.id,
    ).online === true,
    'Active user did not appear online',
  )
  await call(
    '/api/me/settings',
    outsider,
    {
      notificationSettings: {},
      privacySettings: { showOnlineStatus: false },
      preferences: {},
      adminNotificationSettings: {},
      adminPreferences: {},
    },
    'PUT',
  )
  assert(
    (await call('/api/chats/presence', student)).data.users.find(
      (person) => person.id === outsider.id,
    ).online === false,
    'Hidden online status was exposed',
  )
  assert(
    (await call('/api/chats', outsider)).data.chats.some((chat) =>
      chat.messages.some((message) => message.text === 'Chat test message'),
    ),
    'Recipient did not receive the text chat message',
  )
  const callEntry = await call(`/api/chats/${ids.chats[0]}/calls`, student, {
    type: 'video',
    durationSeconds: 74,
  })
  assert(callEntry.status === 201, 'Completed call was not saved')
  assert(
    (await call('/api/chats', outsider)).data.chats.some((chat) =>
      chat.messages.some(
        (message) =>
          message.id === callEntry.data.message.id &&
          message.call?.type === 'video' &&
          message.call.durationSeconds === 74,
      ),
    ),
    'Recipient did not receive completed call details',
  )
  assert(
    (
      await call(`/api/chats/${ids.chats[0]}/calls`, lecturer, {
        type: 'audio',
        durationSeconds: 2,
      })
    ).status === 404,
    'Unrelated user could write a call event into this chat',
  )
  assert(
    (await call(`/api/chats/${ids.chats[0]}`, student, null, 'DELETE')).status === 200 &&
      !(await call('/api/chats', student)).data.chats.some(
        (chat) => chat.id === shared.data.chatId,
      ) &&
      (await call('/api/chats', outsider)).data.chats.some(
        (chat) => chat.id === shared.data.chatId,
      ),
    'Deleting a private chat was not persistent or hid it for the other participant',
  )
  const reopenedPrivate = await call('/api/chats/private', student, {
    recipientUserId: outsider.id,
  })
  assert(reopenedPrivate.data.chatId === shared.data.chatId, 'Reopening created a duplicate chat')
  assert(
    (await call('/api/chats', student)).data.chats.find((chat) => chat.id === shared.data.chatId)
      ?.messages.length === 0 &&
      (await call('/api/chats', outsider)).data.chats
        .find((chat) => chat.id === shared.data.chatId)
        ?.messages.some((message) => message.text === 'Chat test message'),
    'Reopening exposed deleted history or removed the other participant’s history',
  )
  await call(`/api/chats/${ids.chats[0]}/messages`, student, { text: 'Fresh conversation' })
  assert(
    (await call('/api/chats', student)).data.chats
      .find((chat) => chat.id === shared.data.chatId)
      ?.messages.map((message) => message.text)
      .join() === 'Fresh conversation',
    'Sending again restored deleted messages',
  )
  await call(`/api/chats/${ids.chats[0]}`, student, null, 'DELETE')
  await call(`/api/chats/${ids.chats[0]}/messages`, outsider, { text: 'A new message' })
  assert(
    (await call('/api/chats', student)).data.chats
      .find((chat) => chat.id === shared.data.chatId)
      ?.messages.map((message) => message.text)
      .join() === 'A new message',
    'Incoming message did not reopen the chat with only new history',
  )
  const groupChatId = (
    await pool.query(
      "INSERT INTO chats (chat_type, chat_name, created_by_user_id) VALUES ('group', $1, $2) RETURNING chat_id",
      [`Test group ${suffix}`, lecturer.id],
    )
  ).rows[0].chat_id
  ids.chats.push(groupChatId)
  await pool.query('INSERT INTO chat_participants (chat_id, user_id) VALUES ($1, $2), ($1, $3)', [
    groupChatId,
    lecturer.id,
    student.id,
  ])
  const groupMessage = await pool.query(
    'INSERT INTO messages (chat_id, sender_user_id, text, media_url) VALUES ($1, $2, $3, $4) RETURNING message_id',
    [
      groupChatId,
      lecturer.id,
      'Group resource https://example.org/resource',
      '/uploads/group/sample.pdf',
    ],
  )
  const groupChats = (await call('/api/chats', student)).data.chats
  const groupChat = groupChats.find((chat) => chat.serverId === groupChatId)
  assert(
    groupChat?.isGroup &&
      groupChat.members.some(
        (member) => member.id === lecturer.id && member.avatar === avatar.data.avatarUrl,
      ) &&
      groupChat.messages[0].senderId === lecturer.id &&
      groupChat.messages[0].senderAvatar === avatar.data.avatarUrl &&
      groupChat.messages[0].senderName === 'Lecturer Posttest' &&
      groupChat.messages[0].mediaUrl === `/api/chats/files/${groupMessage.rows[0].message_id}`,
    'Group chat details or sender information did not load',
  )
  assert(
    (await call(`/api/chats/${groupChatId}`, student, null, 'DELETE')).status === 200 &&
      !(await call('/api/chats', student)).data.chats.some(
        (chat) => chat.serverId === groupChatId,
      ) &&
      (await call('/api/chats', lecturer)).data.chats.some((chat) => chat.serverId === groupChatId),
    'Deleting a group chat was not private to the current user',
  )
  assert(
    (await call(`/api/chats/${groupChatId}/restore`, student, {}, 'POST')).status === 200 &&
      (await call('/api/chats', student)).data.chats.find((chat) => chat.serverId === groupChatId)
        ?.messages.length === 0,
    'Searching for a hidden group exposed deleted history',
  )
  const search = (await call('/api/chats/search', student)).data.results
  assert(
    search.some((item) => item.id === outsider.id && item.category === 'Connected Users') &&
      search.some((item) => item.id === lecturer.id && item.category === 'Group Members') &&
      search.some((item) => item.id === groupChatId && item.category === 'Existing Groups') &&
      !search.some((item) => item.type === 'user' && item.id === admin.id),
    'Chat search did not limit results to connections and shared groups',
  )
  assert(
    (await call('/api/chats/search?q=Lecturer', student)).data.results.some(
      (item) => item.id === lecturer.id && item.type === 'user',
    ) &&
      (
        await call(`/api/chats/search?q=${encodeURIComponent(`Test group ${suffix}`)}`, student)
      ).data.results.some((item) => item.id === groupChatId && item.type === 'group'),
    'Chat search did not find eligible people and groups by name',
  )
  assert(
    (await call('/api/chats/private', student, { recipientUserId: outsider.id })).data.chatId ===
      shared.data.chatId,
    'Opening an existing conversation created a duplicate',
  )
  const frequentChatId = (
    await pool.query(
      "INSERT INTO chats (chat_type, created_by_user_id) VALUES ('private', $1) RETURNING chat_id",
      [student.id],
    )
  ).rows[0].chat_id
  ids.chats.push(frequentChatId)
  await pool.query('INSERT INTO chat_participants (chat_id, user_id) VALUES ($1, $2), ($1, $3)', [
    frequentChatId,
    student.id,
    lecturer.id,
  ])
  await pool.query(
    'INSERT INTO messages (chat_id, sender_user_id, text) VALUES ($1, $2, $3), ($1, $4, $5)',
    [frequentChatId, student.id, 'First message', lecturer.id, 'Second message'],
  )
  assert(
    (await call('/api/chats/search', student)).data.results.some(
      (item) => item.id === lecturer.id && item.category === 'Frequently Contacted Users',
    ),
    'Frequently contacted user was missing from chat search',
  )
  const opened = await call('/api/chats/private', student, { recipientUserId: lecturer.id })
  assert(opened.status === 200, 'Could not open a group member conversation')
  ids.chats.push(Number(opened.data.chatId.slice(3)))
  const reopened = await call('/api/chats/private', student, { recipientUserId: lecturer.id })
  assert(reopened.data.chatId === opened.data.chatId, 'Duplicate private chat was created')
  assert(
    (await call(`/api/admin/reports/${report.data.id}`, admin, { action: 'resolve' }, 'PATCH'))
      .status === 400,
    'A report could still be resolved without a moderation decision',
  )
  const removalReport = await call(`/api/posts/${media.data.post.id}/report`, outsider, {
    reason: 'inappropriate',
  })
  ids.reports.push(removalReport.data.id)
  assert(
    (
      await call(
        `/api/admin/reports/${removalReport.data.id}`,
        admin,
        { action: 'remove' },
        'PATCH',
      )
    ).data.status === 'resolved',
    'Admin could not remove a reported post',
  )
  assert(
    !(await call('/api/posts', outsider)).data.posts.some((post) => post.id === media.data.post.id),
    'Removed post remained visible',
  )
  assert(
    (await call(`/api/connections/users/${outsider.id}`, lecturer, null, 'DELETE')).status === 404,
    "A third party removed another pair's connection",
  )
  assert(
    (await call(`/api/connections/users/${outsider.id}`, student, null, 'DELETE')).data.state ===
      'connect',
    'Removing a connection failed',
  )
  assert(
    (await call('/api/connections/overview', student)).data.connectionCount ===
      studentConnectionsBefore.connectionCount &&
      (await call('/api/connections/overview', outsider)).data.connectionCount ===
        outsiderConnectionsBefore.connectionCount &&
      !(await call('/api/connections/overview', outsider)).data.connections.some(
        (person) => person.id === student.id,
      ),
    'Removing a connection did not update both profiles',
  )
  const newRequest = await call('/api/connections/requests', outsider, { targetUserId: student.id })
  assert(
    newRequest.status === 201 &&
      (await call('/api/connections/overview', student)).data.connectionCount ===
        studentConnectionsBefore.connectionCount &&
      (await call(`/api/connections/${newRequest.data.connectionId}/accept`, student, {})).data
        .state === 'connected',
    'A removed connection could not be requested and accepted again',
  )
  const manualGroup = await call('/api/chats/groups', student, {
    name: `Study chat ${suffix}`,
    memberIds: [outsider.id],
  })
  assert(manualGroup.status === 201, 'Student could not create a group chat')
  const manualGroupId = Number(manualGroup.data.chatId.slice(3))
  assert(
    (await call('/api/chats', outsider)).data.chats.find((chat) => chat.serverId === manualGroupId)
      ?.members.length === 2,
    'Created group was not visible to its members',
  )
  assert(
    (await call(`/api/chats/${manualGroupId}/members/${outsider.id}`, lecturer, null, 'DELETE'))
      .status === 403,
    'A non-creator removed a group member',
  )
  await call(`/api/chats/${manualGroupId}/messages`, outsider, { text: 'Old group message' })
  assert(
    (await call(`/api/chats/${manualGroupId}/members/${outsider.id}`, student, null, 'DELETE'))
      .status === 200 &&
      !(await call('/api/chats', outsider)).data.chats.some(
        (chat) => chat.serverId === manualGroupId,
      ) &&
      (await call(`/api/chats/${manualGroupId}/messages`, outsider, { text: 'Not allowed' }))
        .status === 404,
    'Removed member retained access to a group chat',
  )
  assert(
    (await call(`/api/chats/${manualGroupId}/members`, student, { userId: outsider.id })).status ===
      201 &&
      (await call('/api/chats', outsider)).data.chats.find(
        (chat) => chat.serverId === manualGroupId,
      )?.messages.length === 0,
    'Re-added member could see messages from before rejoining',
  )
  await pool.query('UPDATE students SET group_id = $2 WHERE user_id = $1', [
    student.id,
    ids.groups[1],
  ])
  const movedChats = (await call('/api/chats', student)).data.chats
  assert(
    !movedChats.some((chat) => chat.id === subjectChat.id) &&
      movedChats.some(
        (chat) =>
          chat.subjectChat &&
          chat.id !== subjectChat.id &&
          chat.members.some((member) => member.id === outsider.id),
      ),
    'Moving academic groups did not update automatic subject chat membership',
  )
  await pool.query('UPDATE users SET is_active = FALSE WHERE user_id = $1', [student.id])
  assert(
    !(await call('/api/chats', lecturer)).data.chats.some(
      (chat) => chat.subjectChat && chat.members.some((member) => member.id === student.id),
    ),
    'Suspended student remained in a subject chat',
  )
  await pool.query('UPDATE users SET is_active = TRUE WHERE user_id = $1', [student.id])
  assert(
    (await call('/api/chats', student)).data.chats.some((chat) => chat.subjectChat),
    'Reactivated student did not regain their subject chat',
  )
  console.log(
    'Posts, media, quizzes, comments, moderation, notifications, connections, and chats passed.',
  )
} finally {
  if (ids.reports.length)
    await pool.query('DELETE FROM content_reports WHERE report_id = ANY($1)', [ids.reports])
  if (ids.chats.length) await pool.query('DELETE FROM chats WHERE chat_id = ANY($1)', [ids.chats])
  if (ids.users.length)
    await pool.query('DELETE FROM chats WHERE chat_type = $1 AND created_by_user_id = ANY($2)', [
      'group',
      ids.users,
    ])
  if (ids.posts.length)
    await pool.query('DELETE FROM notifications WHERE related_post_id = ANY($1)', [ids.posts])
  if (ids.posts.length) await pool.query('DELETE FROM posts WHERE post_id = ANY($1)', [ids.posts])
  if (ids.avatar) await unlink(ids.avatar).catch(() => {})
  if (ids.subject)
    await pool.query('DELETE FROM group_subjects WHERE subject_id = $1', [ids.subject])
  await pool.query('DELETE FROM admin_email_allowlist WHERE email = $1', [
    `post-test-${suffix}-Admin@polytechnic.am`.toLowerCase(),
  ])
  if (ids.users.length) await pool.query('DELETE FROM users WHERE user_id = ANY($1)', [ids.users])
  if (ids.subject) await pool.query('DELETE FROM subjects WHERE subject_id = $1', [ids.subject])
  if (ids.groups.length)
    await pool.query('DELETE FROM academic_groups WHERE group_id = ANY($1)', [ids.groups])
  if (ids.department)
    await pool.query('DELETE FROM departments WHERE department_id = $1', [ids.department])
  for (const name of ids.media)
    await unlink(fileURLToPath(new URL(`../uploads/posts/${name}`, import.meta.url))).catch(
      () => {},
    )
  await pool.end()
}
