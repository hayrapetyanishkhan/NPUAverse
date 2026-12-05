import { createHash, randomBytes } from 'node:crypto'

import { app } from '../src/app.js'
import { pool } from '../src/db/pool.js'

const suffix = randomBytes(5).toString('hex')
const users = []
const chats = []
const academic = {}
const server = app.listen(0, '127.0.0.1')
const assert = (condition, message) => {
  if (!condition) throw new Error(message)
}

async function makeUser(name, role = 'student') {
  const result = await pool.query(
    `INSERT INTO users (email, password_hash, first_name, is_verified)
     VALUES ($1, 'test-only', $2, TRUE) RETURNING user_id`,
    [`chat-test-${suffix}-${name}@polytechnic.am`, name],
  )
  const id = result.rows[0].user_id
  users.push(id)
  await pool.query(
    `INSERT INTO user_roles (user_id, role_id)
     SELECT $1, role_id FROM roles WHERE name = $2`,
    [id, role],
  )
  const token = randomBytes(32).toString('base64url')
  await pool.query(
    `INSERT INTO user_sessions (user_id, token_hash, expires_at_utc)
     VALUES ($1, $2, CURRENT_TIMESTAMP + interval '1 day')`,
    [id, createHash('sha256').update(token).digest('hex')],
  )
  return { id, token }
}

async function call(actor, path, method = 'GET', body) {
  const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
    method,
    headers: {
      Cookie: `npuaverse_session=${actor.token}`,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  return {
    status: response.status,
    data: response.headers.get('content-type')?.includes('json')
      ? await response.json()
      : await response.arrayBuffer(),
  }
}

try {
  await new Promise((resolve, reject) => {
    server.once('listening', resolve)
    server.once('error', reject)
  })

  const owner = await makeUser('Owner')
  const member = await makeUser('Member')
  const nextOwner = await makeUser('NextOwner')

  await pool.query(
    `INSERT INTO connections (requester_user_id, target_user_id, connection_status, responded_at_utc)
     VALUES ($1, $2, 'accepted', CURRENT_TIMESTAMP),
            ($1, $3, 'accepted', CURRENT_TIMESTAMP)`,
    [owner.id, member.id, nextOwner.id],
  )

  const created = await call(owner, '/api/chats/groups', 'POST', {
    name: `Chat flow ${suffix}`,
    memberIds: [member.id, nextOwner.id],
  })
  assert(created.status === 201, 'Group creation failed.')
  const chatId = created.data.chatId.slice(3)
  chats.push(chatId)

  const png =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/kS8AAAAASUVORK5CYII='
  const sent = await call(owner, `/api/chats/${chatId}/messages`, 'POST', {
    text: 'Test image',
    file: { name: 'test.png', type: 'image/png', dataUrl: `data:image/png;base64,${png}` },
  })
  assert(sent.status === 201 && sent.data.message.mediaName === 'test.png', 'Media send failed.')
  const messageId = Number(sent.data.message.id.split('-').at(-1))
  const conversation = async (actor) =>
    (await call(actor, '/api/chats')).data.chats.find((chat) => chat.serverId === Number(chatId))
  assert(
    (await conversation(owner)).messages[0].status === 'sent',
    'A new message was marked delivered too early.',
  )
  assert(
    (await conversation(member)).unreadCount === 1,
    'Incoming message did not count as unread.',
  )
  await call(member, '/api/chats/receipts', 'POST', { messageIds: [messageId] })
  assert(
    (await conversation(owner)).messages[0].status === 'delivered',
    'Recipient delivery was not reflected.',
  )
  await call(member, '/api/chats/receipts', 'POST', {
    messageIds: [messageId],
    readChatId: Number(chatId),
  })
  assert(
    (await conversation(owner)).messages[0].status === 'read',
    'Recipient read status was not reflected.',
  )
  assert(
    (await conversation(member)).unreadCount === 0,
    'Reading the message did not clear unread status.',
  )
  await call(member, `/api/chats/${chatId}/preferences`, 'PATCH', {
    pinned: true,
    archived: true,
    muted: true,
  })
  const preferences = await conversation(member)
  assert(
    preferences.pinned && preferences.archived && preferences.muted,
    'Chat preferences did not persist.',
  )
  assert(!(await conversation(owner)).muted, 'Changing chat preferences affected another user.')
  const fileUrl = sent.data.message.mediaUrl
  const image = await call(member, fileUrl)
  assert(
    image.status === 200 && image.data.byteLength > 0,
    'Group member could not read the image.',
  )

  const document = await call(owner, `/api/chats/${chatId}/messages`, 'POST', {
    text: '',
    file: {
      name: 'notes.txt',
      type: 'text/plain',
      dataUrl: `data:text/plain;base64,${Buffer.from('Study notes').toString('base64')}`,
    },
  })
  assert(
    document.status === 201 && document.data.message.mediaName === 'notes.txt',
    'File-only message failed.',
  )
  assert(
    (await call(member, document.data.message.mediaUrl)).status === 200,
    'Group member could not download the file.',
  )

  assert(
    (await call(member, `/api/chats/${chatId}/leave`, 'POST')).status === 200,
    'Member could not leave.',
  )
  assert(
    !(await call(member, '/api/chats')).data.chats.some((chat) => chat.serverId === Number(chatId)),
    'Left group remained in the chat list.',
  )
  assert((await call(member, fileUrl)).status === 404, 'Former member could still read the file.')
  assert(
    (await call(member, document.data.message.mediaUrl)).status === 404,
    'Former member could still download the file.',
  )
  assert(
    (await call(member, `/api/chats/${chatId}/messages`, 'POST', { text: 'Should fail' }))
      .status === 404,
    'Former member could still send messages.',
  )

  assert(
    (await call(owner, `/api/chats/${chatId}/leave`, 'POST')).status === 200,
    'Group owner could not leave.',
  )
  const transferred = await pool.query('SELECT created_by_user_id FROM chats WHERE chat_id = $1', [
    chatId,
  ])
  assert(transferred.rows[0].created_by_user_id === nextOwner.id, 'Ownership was not transferred.')
  assert((await call(owner, fileUrl)).status === 404, 'Former owner could still read the file.')
  assert(
    (await call(nextOwner, `/api/chats/${chatId}/group`, 'DELETE')).status === 200,
    'New group owner could not delete the group.',
  )
  chats.pop()
  assert((await call(nextOwner, fileUrl)).status === 404, 'Deleted group file remained accessible.')

  const lecturer = await makeUser('Lecturer', 'lecturer')
  academic.departmentId = (
    await pool.query('INSERT INTO departments (name) VALUES ($1) RETURNING department_id', [
      `Chat test department ${suffix}`,
    ])
  ).rows[0].department_id
  academic.groupId = (
    await pool.query(
      'INSERT INTO academic_groups (name, department_id) VALUES ($1, $2) RETURNING group_id',
      [`CHAT${suffix}`, academic.departmentId],
    )
  ).rows[0].group_id
  academic.subjectId = (
    await pool.query('INSERT INTO subjects (name) VALUES ($1) RETURNING subject_id', [
      `Chat test subject ${suffix}`,
    ])
  ).rows[0].subject_id
  await pool.query('UPDATE students SET group_id = $1 WHERE user_id = $2', [
    academic.groupId,
    member.id,
  ])
  academic.assignmentId = (
    await pool.query(
      `INSERT INTO group_subjects (group_id, subject_id, lecturer_user_id)
     VALUES ($1, $2, $3) RETURNING group_subject_id`,
      [academic.groupId, academic.subjectId, lecturer.id],
    )
  ).rows[0].group_subject_id
  const subjectChat = await pool.query('SELECT chat_id FROM chats WHERE group_subject_id = $1', [
    academic.assignmentId,
  ])
  const subjectChatId = subjectChat.rows[0].chat_id
  chats.push(subjectChatId)
  assert(
    (await call(member, `/api/chats/${subjectChatId}/leave`, 'POST')).status === 200,
    'Student could not leave an automatic subject chat.',
  )
  await pool.query('SELECT sync_subject_chat($1)', [academic.assignmentId])
  const membership = await pool.query(
    `SELECT left_at_utc, left_voluntarily FROM chat_participants
     WHERE chat_id = $1 AND user_id = $2`,
    [subjectChatId, member.id],
  )
  assert(
    membership.rows[0].left_at_utc && membership.rows[0].left_voluntarily,
    'Academic sync silently rejoined a student who left.',
  )

  console.log('Chat media, group leave, ownership transfer, deletion, and subject opt-out passed.')
} finally {
  for (const chatId of chats) {
    await pool.query('DELETE FROM messages WHERE chat_id = $1', [chatId])
    await pool.query('DELETE FROM chats WHERE chat_id = $1', [chatId])
  }
  if (academic.assignmentId)
    await pool.query('DELETE FROM group_subjects WHERE group_subject_id = $1', [
      academic.assignmentId,
    ])
  if (academic.groupId)
    await pool.query('UPDATE students SET group_id = NULL WHERE group_id = $1', [academic.groupId])
  if (academic.groupId)
    await pool.query('DELETE FROM academic_groups WHERE group_id = $1', [academic.groupId])
  if (academic.subjectId)
    await pool.query('DELETE FROM subjects WHERE subject_id = $1', [academic.subjectId])
  if (academic.departmentId)
    await pool.query('DELETE FROM departments WHERE department_id = $1', [academic.departmentId])
  if (users.length) await pool.query('DELETE FROM users WHERE user_id = ANY($1)', [users])
  if (server.listening) await new Promise((resolve) => server.close(resolve))
  await pool.end()
}
