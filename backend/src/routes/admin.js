import { httpError as fail, readJson, sendJson as json } from '../http/json.js'
import { box } from '../db/box.js'
import { currentUser } from '../services/current-user.js'

function id(value) {
  const parsed = Number(value)
  if (!Number.isSafeInteger(parsed) || parsed < 1) throw fail('Invalid ID.')
  return parsed
}

function optionalId(value) {
  return value === null ? null : id(value)
}

function name(value, maxLength) {
  const trimmed = typeof value === 'string' ? value.trim() : ''
  if (!trimmed || trimmed.length > maxLength) throw fail('Enter a valid name.')
  return trimmed
}

function databaseError(error) {
  if (error.code === '23505') throw fail('This item already exists.', 409)
  if (error.code === '23503') throw fail('This item is in use or does not exist.', 409)
  throw error
}

async function run(name, values) {
  try {
    return await box.run(name, values)
  } catch (error) {
    databaseError(error)
  }
}

export async function admin(request, response, path) {
  const user = await currentUser(request)
  if (!user) return json(response, 401, { error: 'Sign in to continue.' })
  if (!user.roles.includes('admin')) throw fail('Admin access required.', 403)

  if (path === '/api/admin/security-settings' && request.method === 'GET') {
    const result = await run('admin/get-security-settings')
    return json(response, 200, { settings: result.rows[0] })
  }

  if (path === '/api/admin/security-settings' && request.method === 'PATCH') {
    const body = await readJson(request)
    const { requireEmailVerification, sessionTimeoutMinutes } = body
    if (
      Object.keys(body).some(
        (key) => !['requireEmailVerification', 'sessionTimeoutMinutes'].includes(key),
      ) ||
      (requireEmailVerification === undefined && sessionTimeoutMinutes === undefined) ||
      (requireEmailVerification !== undefined && typeof requireEmailVerification !== 'boolean') ||
      (sessionTimeoutMinutes !== undefined &&
        (!Number.isInteger(sessionTimeoutMinutes) ||
          sessionTimeoutMinutes < 5 ||
          sessionTimeoutMinutes > 1440))
    )
      throw fail(
        'Enter valid security settings. Session timeout must be between 5 and 1440 minutes.',
      )

    const result = await run('admin/update-security-settings', [
      requireEmailVerification ?? null,
      sessionTimeoutMinutes ?? null,
    ])
    return json(response, 200, { settings: result.rows[0] })
  }

  if (request.method === 'GET' && path === '/api/admin/users') {
    const result = await run('admin/list-users')
    return json(response, 200, { users: result.rows })
  }

  if (request.method === 'GET' && path === '/api/admin/academic-data') {
    const [departments, subjects, groups, assignments] = await Promise.all([
      run('admin/list-departments'),
      run('admin/list-subjects'),
      run('admin/list-groups'),
      run('admin/list-teaching-assignments'),
    ])
    return json(response, 200, {
      departments: departments.rows,
      subjects: subjects.rows,
      groups: groups.rows,
      assignments: assignments.rows,
    })
  }

  const userMatch =
    /^\/api\/admin\/users\/(\d+)\/(student-group|lecturer-department|account)$/.exec(path)
  if (request.method === 'PATCH' && userMatch) {
    const targetId = id(userMatch[1])
    const action = userMatch[2]
    const body = await readJson(request)
    let result

    if (action === 'student-group') {
      result = await run('admin/set-student-group', [targetId, optionalId(body.groupId)])
    } else if (action === 'lecturer-department') {
      result = await run('admin/set-lecturer-department', [targetId, optionalId(body.departmentId)])
    } else {
      const valid = ['archive', 'unarchive', 'graduate', 'suspend', 'activate', 'verify']
      if (!valid.includes(body.action)) throw fail('Invalid account action.')
      if (targetId === user.user_id && ['archive', 'suspend'].includes(body.action)) {
        throw fail('You cannot disable your own admin account.', 409)
      }
      if (body.action === 'graduate') {
        if (
          typeof body.graduationDate !== 'string' ||
          !/^\d{4}-\d{2}-\d{2}$/.test(body.graduationDate)
        ) {
          throw fail('Enter a valid graduation date.')
        }
        result = await run('admin/graduate-student', [targetId, body.graduationDate])
      } else if (body.action === 'archive' || body.action === 'unarchive') {
        result = await run('admin/set-student-archive', [targetId, body.action === 'archive'])
      } else if (body.action === 'verify') {
        result = await run('admin/verify-user', [targetId])
      } else {
        result = await run('admin/set-user-active', [targetId, body.action === 'activate'])
      }
    }

    if (!result.rowCount) throw fail('Account or role not found.', 404)
    return json(response, 200, { ok: true })
  }

  const collection = /^\/api\/admin\/(departments|subjects|groups|teaching-assignments)$/.exec(path)
  if (request.method === 'POST' && collection) {
    const body = await readJson(request)
    let result

    switch (collection[1]) {
      case 'departments':
        result = await run('admin/add-department', [name(body.name, 100)])
        break
      case 'subjects':
        result = await run('admin/add-subject', [name(body.name, 100)])
        break
      case 'groups':
        result = await run('admin/add-group', [name(body.name, 50), id(body.departmentId)])
        break
      default:
        result = await run('admin/add-teaching-assignment', [
          id(body.groupId),
          id(body.subjectId),
          id(body.lecturerUserId),
        ])
    }

    if (!result.rowCount) throw fail('Choose existing academic records and a lecturer.', 404)
    return json(response, 201, { item: result.rows[0] })
  }

  const deleteMatch =
    /^\/api\/admin\/(departments|subjects|groups|teaching-assignments)\/(\d+)$/.exec(path)
  if (request.method === 'DELETE' && deleteMatch) {
    const query = {
      departments: 'admin/delete-department',
      subjects: 'admin/delete-subject',
      groups: 'admin/delete-group',
      'teaching-assignments': 'admin/delete-teaching-assignment',
    }[deleteMatch[1]]
    const result = await run(query, [id(deleteMatch[2])])
    if (!result.rowCount) throw fail('Academic record not found.', 404)
    return json(response, 200, { ok: true })
  }
}
