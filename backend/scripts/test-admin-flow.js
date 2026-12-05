import { createHash, randomBytes } from 'node:crypto'

import { app } from '../src/app.js'
import { pool } from '../src/db/pool.js'

const suffix = randomBytes(5).toString('hex')
const ids = { users: [], departments: [], subjects: [], groups: [], assignments: [] }
const server = app.listen(0, '127.0.0.1')

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

async function makeUser(role) {
  const user = await pool.query(
    `INSERT INTO users (email, password_hash, first_name, last_name, is_verified)
     VALUES ($1, 'test-only', $2, 'AdminFlow', TRUE) RETURNING user_id`,
    [`admin-flow-${suffix}-${role}@polytechnic.am`, role],
  )
  const userId = user.rows[0].user_id
  ids.users.push(userId)
  await pool.query(
    'INSERT INTO user_roles (user_id, role_id) SELECT $1, role_id FROM roles WHERE name = $2',
    [userId, role],
  )
  if (role === 'admin') {
    await pool.query('INSERT INTO admin_email_allowlist(email) VALUES ($1)', [
      `admin-flow-${suffix}-${role}@polytechnic.am`,
    ])
  }
  const token = randomBytes(32).toString('base64url')
  await pool.query(
    `INSERT INTO user_sessions (user_id, token_hash, expires_at_utc)
     VALUES ($1, $2, CURRENT_TIMESTAMP + interval '1 day')`,
    [userId, createHash('sha256').update(token).digest('hex')],
  )
  return { userId, token }
}

try {
  await new Promise((resolve, reject) => {
    server.once('listening', resolve)
    server.once('error', reject)
  })
  const base = `http://127.0.0.1:${server.address().port}`
  const admin = await makeUser('admin')
  const student = await makeUser('student')
  const lecturer = await makeUser('lecturer')

  async function call(actor, path, method = 'GET', body) {
    const response = await fetch(`${base}/api/admin/${path}`, {
      method,
      headers: {
        Cookie: `npuaverse_session=${actor.token}`,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
    return { status: response.status, data: await response.json() }
  }

  assert((await call(student, 'users')).status === 403, 'Student must not access admin API.')
  assert(
    (await call(lecturer, 'academic-data')).status === 403,
    'Lecturer must not access admin API.',
  )

  const department = await call(admin, 'departments', 'POST', { name: `Test ${suffix}` })
  assert(department.status === 201, 'Department creation failed.')
  ids.departments.push(department.data.item.id)

  const subject = await call(admin, 'subjects', 'POST', { name: `Test subject ${suffix}` })
  assert(subject.status === 201, 'Subject creation failed.')
  ids.subjects.push(subject.data.item.id)

  const group = await call(admin, 'groups', 'POST', {
    name: `T${suffix}`,
    departmentId: department.data.item.id,
  })
  assert(group.status === 201, 'Group creation failed.')
  ids.groups.push(group.data.item.id)

  assert(
    (await call(admin, 'departments', 'POST', { name: `Test ${suffix}` })).status === 409,
    'Duplicate department should be rejected.',
  )
  assert(
    (await call(admin, `departments/${department.data.item.id}`, 'DELETE')).status === 409,
    'A department with a group should not be deleted.',
  )

  const groupUpdate = await call(admin, `users/${student.userId}/student-group`, 'PATCH', {
    groupId: group.data.item.id,
  })
  assert(groupUpdate.status === 200, 'Student group assignment failed.')

  const departmentUpdate = await call(
    admin,
    `users/${lecturer.userId}/lecturer-department`,
    'PATCH',
    { departmentId: department.data.item.id },
  )
  assert(departmentUpdate.status === 200, 'Lecturer department assignment failed.')
  const lecturerProfile = await fetch(`${base}/api/me/profile`, {
    headers: { Cookie: `npuaverse_session=${lecturer.token}` },
  }).then((response) => response.json())
  assert(
    lecturerProfile.profile.department === `Test ${suffix}`,
    'Assigned department was not visible in lecturer account settings.',
  )
  assert(
    (
      await call(admin, `users/${student.userId}/lecturer-department`, 'PATCH', {
        departmentId: null,
      })
    ).status === 404,
    'Non-lecturer department assignment should fail.',
  )

  const users = await call(admin, 'users')
  const studentRow = users.data.users.find((user) => user.id === student.userId)
  const lecturerRow = users.data.users.find((user) => user.id === lecturer.userId)
  assert(studentRow?.groupId === group.data.item.id, 'Student group did not persist.')
  assert(
    lecturerRow?.departmentId === department.data.item.id,
    'Lecturer department did not persist.',
  )

  assert(
    (await call(admin, `users/${student.userId}/account`, 'PATCH', { action: 'archive' }))
      .status === 200,
    'Student archive failed.',
  )
  assert(
    (await call(admin, `users/${student.userId}/account`, 'PATCH', { action: 'unarchive' }))
      .status === 200,
    'Student unarchive failed.',
  )
  assert(
    (await call(admin, `users/${lecturer.userId}/account`, 'PATCH', { action: 'suspend' }))
      .status === 200,
    'Account suspension failed.',
  )
  assert(
    (await call(admin, `users/${lecturer.userId}/account`, 'PATCH', { action: 'activate' }))
      .status === 200,
    'Account activation failed.',
  )
  assert(
    (await call(admin, `users/${admin.userId}/account`, 'PATCH', { action: 'suspend' })).status ===
      409,
    'Admin should not be able to suspend their own account.',
  )

  const teaching = await call(admin, 'teaching-assignments', 'POST', {
    groupId: group.data.item.id,
    subjectId: subject.data.item.id,
    lecturerUserId: lecturer.userId,
  })
  assert(teaching.status === 201, 'Teaching assignment failed.')
  ids.assignments.push(teaching.data.item.id)
  const studentChats = await fetch(`${base}/api/chats`, {
    headers: { Cookie: `npuaverse_session=${student.token}` },
  }).then((response) => response.json())
  assert(
    studentChats.chats.some(
      (chat) => chat.subjectChat && chat.members.some((member) => member.id === lecturer.userId),
    ),
    'Admin teaching assignment did not create a subject chat for its students and lecturer.',
  )

  const lecturerAssignments = await fetch(`${base}/api/lecturer/assignments`, {
    headers: { Cookie: `npuaverse_session=${lecturer.token}` },
  }).then((response) => response.json())
  assert(
    lecturerAssignments.assignments.some((item) => item.id === teaching.data.item.id),
    'Teaching assignment was not visible to the lecturer.',
  )

  console.log('Admin academic assignment flow passed.')
} finally {
  try {
    if (ids.users.length)
      await pool.query('DELETE FROM chats WHERE chat_type = $1 AND created_by_user_id = ANY($2)', [
        'group',
        ids.users,
      ])
    if (ids.assignments.length)
      await pool.query('DELETE FROM group_subjects WHERE group_subject_id = ANY($1::int[])', [
        ids.assignments,
      ])
    await pool.query('DELETE FROM admin_email_allowlist WHERE email = $1', [
      `admin-flow-${suffix}-admin@polytechnic.am`,
    ])
    if (ids.users.length)
      await pool.query('DELETE FROM users WHERE user_id = ANY($1::int[])', [ids.users])
    if (ids.groups.length)
      await pool.query('DELETE FROM academic_groups WHERE group_id = ANY($1::int[])', [ids.groups])
    if (ids.subjects.length)
      await pool.query('DELETE FROM subjects WHERE subject_id = ANY($1::int[])', [ids.subjects])
    if (ids.departments.length)
      await pool.query('DELETE FROM departments WHERE department_id = ANY($1::int[])', [
        ids.departments,
      ])
  } finally {
    if (server.listening) await new Promise((resolve) => server.close(resolve))
    await pool.end()
  }
}
