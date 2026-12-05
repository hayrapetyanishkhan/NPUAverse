import { createHash, randomBytes } from 'node:crypto'
import { Readable } from 'node:stream'
import { unlink } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { pool } from '../src/db/pool.js'
import { resources } from '../src/routes/resources.js'

const suffix = randomBytes(5).toString('hex')
const ids = { users: [], groups: [], subjects: [], assignments: [], resources: [], files: [] }
const assert = (condition, message) => {
  if (!condition) throw new Error(message)
}

async function makeUser(role, name) {
  const id = (
    await pool.query(
      "INSERT INTO users (email, password_hash, first_name, last_name, is_verified) VALUES ($1, 'test-only', $2, 'ResourceTest', true) RETURNING user_id",
      [`resource-${suffix}-${name}@polytechnic.am`, name],
    )
  ).rows[0].user_id
  ids.users.push(id)
  await pool.query(
    'INSERT INTO user_roles (user_id, role_id) SELECT $1, role_id FROM roles WHERE name = $2',
    [id, role],
  )
  const token = randomBytes(32).toString('base64url')
  await pool.query(
    "INSERT INTO user_sessions (user_id, token_hash, expires_at_utc) VALUES ($1, $2, CURRENT_TIMESTAMP + interval '1 day')",
    [id, createHash('sha256').update(token).digest('hex')],
  )
  return { id, token }
}

async function call(path, actor, body, method) {
  const request = Readable.from(body ? [Buffer.from(JSON.stringify(body))] : [])
  request.method = method || (body ? 'POST' : 'GET')
  request.url = path
  request.headers = { cookie: `npuaverse_session=${actor.token}` }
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
  try {
    await resources(request, response, path.split('?')[0])
  } catch (error) {
    if (!error.status) throw error
    response.status = error.status
    response.data = { error: error.message }
  }
  return response
}

try {
  const first = await makeUser('lecturer', 'First')
  const second = await makeUser('lecturer', 'Second')
  const student = await makeUser('student', 'Student')
  ids.department = (
    await pool.query('INSERT INTO departments (name) VALUES ($1) RETURNING department_id', [
      `Resource test ${suffix}`,
    ])
  ).rows[0].department_id
  for (const name of [`RG${suffix}A`, `RG${suffix}B`])
    ids.groups.push(
      (
        await pool.query(
          'INSERT INTO academic_groups (name, department_id) VALUES ($1,$2) RETURNING group_id',
          [name, ids.department],
        )
      ).rows[0].group_id,
    )
  await pool.query(
    'UPDATE lecturers SET employee_number = $2, department_id = $3 WHERE user_id = $1',
    [first.id, `RE${suffix}A`, ids.department],
  )
  await pool.query(
    'UPDATE lecturers SET employee_number = $2, department_id = $3 WHERE user_id = $1',
    [second.id, `RE${suffix}B`, ids.department],
  )
  await pool.query('UPDATE students SET student_number = $2, group_id = $3 WHERE user_id = $1', [
    student.id,
    `RS${suffix}`,
    ids.groups[1],
  ])
  for (const name of [`Resource A ${suffix}`, `Resource B ${suffix}`])
    ids.subjects.push(
      (await pool.query('INSERT INTO subjects (name) VALUES ($1) RETURNING subject_id', [name]))
        .rows[0].subject_id,
    )
  for (const [index, lecturer] of [first, second].entries())
    ids.assignments.push(
      (
        await pool.query(
          'INSERT INTO group_subjects (group_id, subject_id, lecturer_user_id) VALUES ($1,$2,$3) RETURNING group_subject_id',
          [ids.groups[index], ids.subjects[index], lecturer.id],
        )
      ).rows[0].group_subject_id,
    )

  const assignments = await call('/api/lecturer/assignments', first)
  assert(
    assignments.status === 200 &&
      assignments.data.assignments.length === 1 &&
      assignments.data.assignments[0].id === ids.assignments[0],
    'Lecturer assignment filtering failed',
  )
  assert(
    (await call('/api/lecturer/assignments', student)).status === 403,
    'Student could view lecturer assignments or codes',
  )
  assert(
    (
      await call(
        `/api/lecturer/assignments/${ids.assignments[1]}/code`,
        first,
        { code: 'NOTMINE' },
        'PUT',
      )
    ).status === 404,
    'Foreign code was editable',
  )
  assert(
    (
      await call(
        `/api/lecturer/assignments/${ids.assignments[0]}/code`,
        first,
        { code: `OWN${suffix}` },
        'PUT',
      )
    ).status === 200,
    'Own code was not editable',
  )

  const payload = {
    title: 'Resource attachment test',
    subjectId: ids.subjects[0],
    assignmentIds: [ids.assignments[0]],
    description: 'Integration test',
    urls: ['https://example.org/one', 'https://example.org/two'],
    files: [
      {
        name: 'notes.txt',
        dataUrl: `data:text/plain;base64,${Buffer.from('resource file').toString('base64')}`,
      },
      {
        name: 'slides.pdf',
        dataUrl: `data:application/pdf;base64,${Buffer.from('second file').toString('base64')}`,
      },
    ],
  }
  assert(
    (await call('/api/resources', first, { ...payload, assignmentIds: [ids.assignments[1]] }))
      .status === 403,
    'Foreign group was accepted',
  )
  assert(
    (
      await call('/api/resources', first, {
        ...payload,
        subjectId: ids.subjects[1],
        assignmentIds: [ids.assignments[1]],
      })
    ).status === 403,
    'Foreign subject was accepted',
  )
  assert(
    (await call('/api/resources', student, payload)).status === 403,
    'Student created resource',
  )
  const created = await call('/api/resources', first, payload)
  assert(
    created.status === 201 &&
      created.data.resource.urls.length === 2 &&
      created.data.resource.files.length === 2 &&
      created.data.resource.type === 'mixed',
    'Mixed resource did not save',
  )
  ids.resources.push(created.data.resource.id)
  const filePath = created.data.resource.files[0].url
  ids.files.push(...created.data.resource.files.map((file) => file.url.split('/').at(-1)))
  assert(
    (await call('/api/resources', first)).data.resources.some(
      (item) => item.id === ids.resources[0],
    ),
    'Own resource missing',
  )
  assert(
    !(await call('/api/resources', second)).data.resources.some(
      (item) => item.id === ids.resources[0],
    ),
    'Other lecturer saw resource',
  )
  assert((await call(filePath, second)).status === 404, 'Other lecturer downloaded file')
  assert(
    (await call(filePath, first)).data.toString() === 'resource file',
    'Resource file download failed',
  )
  assert(
    (await call(created.data.resource.files[1].url, first)).data.toString() === 'second file',
    'Second resource file download failed',
  )

  const groupStudent = await makeUser('student', 'GroupStudent')
  await pool.query('UPDATE students SET group_id = $2 WHERE user_id = $1', [
    groupStudent.id,
    ids.groups[0],
  ])
  assert(
    (await call('/api/student/resource-assignments', groupStudent)).data.assignments.some(
      (item) => item.id === ids.assignments[0] && item.hasAccess,
    ) &&
      (await call('/api/resources?view=student', groupStudent)).data.resources.some(
        (item) => item.id === ids.resources[0],
      ) &&
      (await call(filePath, groupStudent)).status === 200,
    'Assigned group student did not receive automatic resource access',
  )
  assert(
    (
      await call(
        `/api/student/resource-assignments/${ids.assignments[0]}/requests`,
        groupStudent,
        {},
      )
    ).status === 409,
    'Assigned group student could request access already granted by membership',
  )
  await pool.query('UPDATE students SET group_id = $2 WHERE user_id = $1', [
    groupStudent.id,
    ids.groups[1],
  ])
  assert(
    !(await call('/api/resources?view=student', groupStudent)).data.resources.some(
      (item) => item.id === ids.resources[0],
    ) && (await call(filePath, groupStudent)).status === 404,
    'Automatic access remained after leaving the assigned group',
  )

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const legacyId = (
      await client.query(
        "INSERT INTO resources (title, resource_type, subject_id, uploaded_by_user_id) VALUES ('Existing book', 'book', $1, $2) RETURNING resource_id",
        [ids.subjects[0], first.id],
      )
    ).rows[0].resource_id
    ids.resources.push(legacyId)
    await client.query(
      'INSERT INTO resource_groups (resource_id, group_subject_id) VALUES ($1,$2)',
      [legacyId, ids.assignments[0]],
    )
    await client.query(
      'INSERT INTO resource_book_urls (resource_id, position, book_url) VALUES ($1,0,$2)',
      [legacyId, 'https://example.org/legacy'],
    )
    const presentationId = (
      await client.query(
        "INSERT INTO resources (title, resource_type, subject_id, uploaded_by_user_id) VALUES ('Existing slides', 'presentation', $1, $2) RETURNING resource_id",
        [ids.subjects[0], first.id],
      )
    ).rows[0].resource_id
    ids.resources.push(presentationId)
    await client.query(
      'INSERT INTO resource_groups (resource_id, group_subject_id) VALUES ($1,$2)',
      [presentationId, ids.assignments[0]],
    )
    await client.query(
      'INSERT INTO resource_files (resource_id, position, file_name, file_url) VALUES ($1,0,$2,$3)',
      [presentationId, 'slides.pptx', 'https://example.org/slides.pptx'],
    )
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
  assert(
    (await call('/api/resources', first)).data.resources.some(
      (item) => item.type === 'book' && item.url === 'https://example.org/legacy',
    ),
    'Existing book resource was not readable',
  )
  assert(
    (await call('/api/resources', first)).data.resources.some(
      (item) =>
        item.type === 'presentation' && item.files[0]?.url === 'https://example.org/slides.pptx',
    ),
    'Existing presentation attachment was not readable',
  )
  const updatedBook = await call(
    `/api/resources/${ids.resources[1]}`,
    first,
    {
      title: 'Updated existing book',
      description: '',
      subjectId: ids.subjects[0],
      assignmentIds: [ids.assignments[0]],
      urls: ['https://example.org/legacy-updated'],
      keepFileIds: [],
      files: [],
    },
    'PATCH',
  )
  assert(
    updatedBook.status === 200 &&
      updatedBook.data.resource.urls[0] === 'https://example.org/legacy-updated',
    'Existing book could not be edited',
  )

  const catalog = await call('/api/student/resource-assignments', student)
  assert(
    catalog.status === 200 &&
      catalog.data.assignments.some((item) => item.id === ids.assignments[0] && !item.hasAccess) &&
      !JSON.stringify(catalog.data).includes(`OWN${suffix}`),
    'Student catalog is missing or exposes access codes',
  )
  assert(
    (await call('/api/resources?view=student', student)).data.resources.length === 0,
    'Student saw resources before access was granted',
  )
  assert(
    (
      await call(`/api/student/resource-assignments/${ids.assignments[0]}/code`, student, {
        code: 'WRONG',
      })
    ).status === 400,
    'An invalid code was accepted',
  )

  const requested = await call(
    `/api/student/resource-assignments/${ids.assignments[0]}/requests`,
    student,
    {},
  )
  assert(requested.status === 201, 'Student request was not saved')
  assert(
    (
      await pool.query(
        'SELECT 1 FROM notifications WHERE related_request_id = $1 AND recipient_user_id = $2',
        [requested.data.request.id, first.id],
      )
    ).rowCount === 1,
    'Lecturer was not notified of the request',
  )
  assert(
    (await call(`/api/student/resource-assignments/${ids.assignments[0]}/requests`, student, {}))
      .status === 409,
    'Duplicate pending request was accepted',
  )
  assert(
    (await call('/api/lecturer/resource-requests', first)).data.requests.some(
      (item) => item.id === requested.data.request.id && item.status === 'pending',
    ) &&
      !(await call('/api/lecturer/resource-requests', second)).data.requests.some(
        (item) => item.id === requested.data.request.id,
      ),
    'Lecturer request ownership failed',
  )
  assert(
    (
      await call(
        `/api/lecturer/resource-requests/${requested.data.request.id}`,
        second,
        { status: 'approved' },
        'PATCH',
      )
    ).status === 404,
    'Another lecturer approved the request',
  )
  assert(
    (
      await call(
        `/api/lecturer/resource-requests/${requested.data.request.id}`,
        first,
        { status: 'rejected' },
        'PATCH',
      )
    ).status === 200 && (await call(filePath, student)).status === 404,
    'Rejection did not preserve access restrictions',
  )

  const cancelled = await call(
    `/api/student/resource-assignments/${ids.assignments[0]}/requests`,
    student,
    {},
  )
  assert(cancelled.status === 201, 'Student could not request again')
  assert(
    (
      await call(
        `/api/student/resource-requests/${cancelled.data.request.id}`,
        student,
        null,
        'DELETE',
      )
    ).status === 200,
    'Student could not cancel the request',
  )

  const approved = await call(
    `/api/student/resource-assignments/${ids.assignments[0]}/requests`,
    student,
    {},
  )
  assert(approved.status === 201, 'Student could not request after cancellation')
  assert(
    (
      await call(
        `/api/lecturer/resource-requests/${approved.data.request.id}`,
        first,
        { status: 'approved' },
        'PATCH',
      )
    ).status === 200 && (await call(filePath, student)).status === 200,
    'Approval did not grant resource access',
  )
  assert(
    (
      await pool.query(
        'SELECT 1 FROM notifications WHERE related_request_id = $1 AND recipient_user_id = $2',
        [approved.data.request.id, student.id],
      )
    ).rowCount === 1,
    'Student was not notified of the approval',
  )
  await pool.query(
    'DELETE FROM resource_access_grants WHERE student_user_id = $1 AND group_subject_id = $2',
    [student.id, ids.assignments[0]],
  )

  assert(
    (
      await call(`/api/student/resource-assignments/${ids.assignments[0]}/code`, student, {
        code: `OWN${suffix}`,
      })
    ).status === 200 && (await call(filePath, student)).status === 200,
    'Valid code did not grant resource access',
  )
  await pool.query(
    'DELETE FROM resource_access_grants WHERE student_user_id = $1 AND group_subject_id = $2',
    [student.id, ids.assignments[0]],
  )

  const added = await call('/api/lecturer/viewers', first, {
    assignmentId: ids.assignments[0],
    studentId: student.id,
  })
  assert(added.status === 201, 'Viewer add failed')
  assert(
    (
      await call('/api/lecturer/viewers', second, {
        assignmentId: ids.assignments[0],
        studentId: student.id,
      })
    ).status === 404,
    'Other lecturer added viewer to foreign assignment',
  )
  const viewers = (await call('/api/lecturer/viewers', first)).data.viewers
  assert(
    viewers.some(
      (item) =>
        item.id === added.data.id &&
        item.groupName !== item.assignedGroupName &&
        item.subjectId === ids.subjects[0],
    ),
    'Other viewer scope failed',
  )
  await pool.query(
    "UPDATE resource_access_grants SET grant_status = 'active', granted_at_utc = CURRENT_TIMESTAMP WHERE grant_id = $1",
    [added.data.id],
  )
  assert(
    (await call('/api/resources', student)).data.resources.some(
      (item) => item.id === ids.resources[0],
    ),
    'Active viewer could not see resource',
  )
  assert((await call(filePath, student)).status === 200, 'Active viewer could not download file')
  assert(
    (await call(`/api/lecturer/viewers/${added.data.id}`, second, null, 'DELETE')).status === 404,
    'Other lecturer removed viewer',
  )
  assert(
    (await call(`/api/lecturer/viewers/${added.data.id}`, first, null, 'DELETE')).status === 200,
    'Own viewer removal failed',
  )
  assert((await call(filePath, student)).status === 404, 'Removed viewer kept file access')
  const edit = {
    title: 'Updated resource',
    description: 'Edited by its lecturer',
    subjectId: ids.subjects[0],
    assignmentIds: [ids.assignments[0]],
    urls: ['https://example.org/updated'],
    keepFileIds: [created.data.resource.files[0].id],
    files: [],
  }
  assert(
    (await call(`/api/resources/${ids.resources[0]}`, second, edit, 'PATCH')).status === 404,
    'Another lecturer edited the resource',
  )
  const updated = await call(`/api/resources/${ids.resources[0]}`, first, edit, 'PATCH')
  assert(
    updated.status === 200 &&
      updated.data.resource.title === edit.title &&
      updated.data.resource.files.length === 1 &&
      updated.data.resource.urls[0] === edit.urls[0],
    'Resource edit did not persist URLs and retained files',
  )
  assert((await call(filePath, first)).status === 200, 'Retained file was removed')
  assert(
    (await call(`/api/resources/${ids.resources[0]}`, second, null, 'DELETE')).status === 404,
    'Another lecturer deleted the resource',
  )
  assert(
    (await call(`/api/resources/${ids.resources[0]}`, first, null, 'DELETE')).status === 200 &&
      !(await call('/api/resources', first)).data.resources.some(
        (item) => item.id === ids.resources[0],
      ),
    'Resource delete did not hide the resource',
  )
  assert((await call(filePath, first)).status === 404, 'Deleted file remained accessible')
  console.log('Resource ownership, access, attachments, edit, and delete passed.')
} finally {
  if (ids.resources.length)
    await pool.query('DELETE FROM resources WHERE resource_id = ANY($1)', [ids.resources])
  if (ids.users.length)
    await pool.query('DELETE FROM chats WHERE chat_type = $1 AND created_by_user_id = ANY($2)', [
      'group',
      ids.users,
    ])
  if (ids.assignments.length) {
    await pool.query('DELETE FROM resource_access_requests WHERE group_subject_id = ANY($1)', [
      ids.assignments,
    ])
    await pool.query('DELETE FROM resource_access_grants WHERE group_subject_id = ANY($1)', [
      ids.assignments,
    ])
    await pool.query('DELETE FROM group_subjects WHERE group_subject_id = ANY($1)', [
      ids.assignments,
    ])
  }
  if (ids.users.length) await pool.query('DELETE FROM users WHERE user_id = ANY($1)', [ids.users])
  if (ids.subjects.length)
    await pool.query('DELETE FROM subjects WHERE subject_id = ANY($1)', [ids.subjects])
  if (ids.groups.length)
    await pool.query('DELETE FROM academic_groups WHERE group_id = ANY($1)', [ids.groups])
  if (ids.department)
    await pool.query('DELETE FROM departments WHERE department_id = $1', [ids.department])
  for (const name of ids.files)
    await unlink(fileURLToPath(new URL(`../uploads/resources/${name}`, import.meta.url))).catch(
      () => {},
    )
  await pool.end()
}
