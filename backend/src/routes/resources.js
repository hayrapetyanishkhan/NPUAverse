import { httpError as fail, readJson, sendJson as json } from '../http/json.js'
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { box } from '../db/box.js'
import { pool } from '../db/pool.js'
import { currentUser } from '../services/current-user.js'

const fileDirectory = fileURLToPath(new URL('../../uploads/resources/', import.meta.url))
function filesFromInput(input) {
  if (!Array.isArray(input) || input.length > 20) throw fail('Attach at most 20 files.')
  return input.map((item) => {
    const name = typeof item?.name === 'string' ? item.name.trim() : ''
    const match =
      typeof item?.dataUrl === 'string'
        ? /^data:[^;,]*;base64,([a-zA-Z0-9+/=]+)$/.exec(item.dataUrl)
        : null
    if (!name || name.length > 255 || name.includes('/') || name.includes('\\') || !match)
      throw fail('Choose a valid file.')
    const data = Buffer.from(match[1], 'base64')
    if (!data.length || data.length > 25 * 1024 * 1024)
      throw fail('Each file must be 25 MB or smaller.')
    return { name, data }
  })
}

function urlsFromInput(input) {
  if (!Array.isArray(input) || input.length > 1000) throw fail('Too many URLs.')
  return input.map((value) => {
    if (typeof value !== 'string' || value.length > 1000) throw fail('Enter a valid URL.')
    try {
      const url = new URL(value.trim())
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Invalid protocol')
      if (url.href.length > 1000) throw new Error('URL too long')
      return url.href
    } catch {
      throw fail('Enter a valid http or https URL.')
    }
  })
}

async function listResources(userId, lecturer) {
  const result = await box.run(
    lecturer ? 'resources/list-lecturer-resources' : 'resources/list-student-resources',
    [userId],
  )
  if (!result.rowCount) return []
  const ids = result.rows.map((row) => row.id)
  const [groups, urls, files] = await Promise.all([
    box.run('resources/list-resource-groups', [ids]),
    box.run('resources/list-resource-urls', [ids]),
    box.run('resources/list-resource-files', [ids]),
  ])
  return result.rows.map((row) => {
    const resourceUrls = urls.rows
      .filter((item) => item.resourceId === row.id)
      .map((item) => item.url)
    const resourceFiles = files.rows
      .filter((item) => item.resourceId === row.id)
      .map((item) => ({ id: item.id, name: item.name, url: item.url }))
    return {
      ...row,
      url: row.url || resourceUrls[0] || resourceFiles[0]?.url || '',
      urls: resourceUrls,
      files: resourceFiles,
      groups: groups.rows.filter((item) => item.resourceId === row.id).map((item) => item.name),
      assignmentIds: groups.rows
        .filter((item) => item.resourceId === row.id)
        .map((item) => item.assignmentId),
    }
  })
}

export async function resources(request, response, path) {
  const user = await currentUser(request)
  if (!user) return json(response, 401, { error: 'Sign in to continue.' })
  const userId = user.user_id
  const lecturer = user.roles.includes('lecturer')
  const student = user.roles.includes('student')

  if (request.method === 'GET' && path === '/api/lecturer/assignments') {
    if (!lecturer) throw fail('Lecturer access required.', 403)
    const result = await box.run('resources/list-lecturer-assignments', [userId])
    return json(response, 200, { assignments: result.rows })
  }

  if (request.method === 'GET' && path === '/api/lecturer/viewers') {
    if (!lecturer) throw fail('Lecturer access required.', 403)
    const result = await box.run('resources/list-lecturer-viewers', [userId])
    return json(response, 200, { viewers: result.rows })
  }

  if (request.method === 'GET' && path === '/api/lecturer/students') {
    if (!lecturer) throw fail('Lecturer access required.', 403)
    const query = new URL(request.url, 'http://localhost').searchParams.get('q')?.trim() || ''
    const result = await box.run('resources/list-students', [query])
    return json(response, 200, { students: result.rows })
  }

  if (request.method === 'GET' && path === '/api/student/resource-assignments') {
    if (!student) throw fail('Student access required.', 403)
    const result = await box.run('resources/list-student-assignments', [userId])
    return json(response, 200, { assignments: result.rows })
  }

  const codeEntry = /^\/api\/student\/resource-assignments\/(\d+)\/code$/.exec(path)
  if (request.method === 'POST' && codeEntry) {
    if (!student) throw fail('Student access required.', 403)
    const input = await readJson(request, 100 * 1024 * 1024, 'Resource upload exceeds 100 MB.')
    const code = typeof input.code === 'string' ? input.code.trim().toUpperCase() : ''
    if (!code || code.length > 50) throw fail('Enter a valid access code.')
    const assignmentId = Number(codeEntry[1])
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const profile = await box.run('resources/lock-student-profile', [userId], client)
      if (!profile.rowCount) throw fail('Student profile not found.', 403)
      const match = await box.run('resources/find-code-assignment', [assignmentId, code], client)
      if (!match.rowCount) throw fail('Invalid access code.', 400)
      await box.run('resources/activate-code-grant', [userId, assignmentId], client)
      await box.run(
        'resources/delete-pending-request-notifications',
        [userId, assignmentId],
        client,
      )
      await box.run('resources/remove-pending-access-request', [userId, assignmentId], client)
      await client.query('COMMIT')
      return json(response, 200, { hasAccess: true })
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  const requestAccess = /^\/api\/student\/resource-assignments\/(\d+)\/requests$/.exec(path)
  if (request.method === 'POST' && requestAccess) {
    if (!student) throw fail('Student access required.', 403)
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const profile = await box.run('resources/lock-student-profile', [userId], client)
      if (!profile.rowCount) throw fail('Student profile not found.', 403)
      const saved = await box.run(
        'resources/create-access-request',
        [userId, Number(requestAccess[1])],
        client,
      )
      if (!saved.rowCount) throw fail('Access already granted or request already pending.', 409)
      await box.run('resources/notify-access-request', [userId, saved.rows[0].id], client)
      await client.query('COMMIT')
      return json(response, 201, { request: saved.rows[0] })
    } catch (error) {
      await client.query('ROLLBACK')
      if (error.code === '23505') throw fail('Request already pending.', 409)
      throw error
    } finally {
      client.release()
    }
  }

  const cancelRequest = /^\/api\/student\/resource-requests\/(\d+)$/.exec(path)
  if (request.method === 'DELETE' && cancelRequest) {
    if (!student) throw fail('Student access required.', 403)
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const requestId = Number(cancelRequest[1])
      await box.run('resources/delete-request-notifications', [requestId, userId], client)
      const cancelled = await box.run(
        'resources/cancel-access-request',
        [requestId, userId],
        client,
      )
      if (!cancelled.rowCount) throw fail('Pending request not found.', 404)
      await client.query('COMMIT')
      return json(response, 200, { ok: true })
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  if (request.method === 'GET' && path === '/api/lecturer/resource-requests') {
    if (!lecturer) throw fail('Lecturer access required.', 403)
    const result = await box.run('resources/list-lecturer-requests', [userId])
    return json(response, 200, { requests: result.rows })
  }

  const reviewRequest = /^\/api\/lecturer\/resource-requests\/(\d+)$/.exec(path)
  if (request.method === 'PATCH' && reviewRequest) {
    if (!lecturer) throw fail('Lecturer access required.', 403)
    const input = await readJson(request, 100 * 1024 * 1024, 'Resource upload exceeds 100 MB.')
    if (!['approved', 'rejected'].includes(input.status)) throw fail('Choose approve or reject.')
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const reviewed = await box.run(
        'resources/review-access-request',
        [Number(reviewRequest[1]), userId, input.status],
        client,
      )
      if (!reviewed.rowCount) throw fail('Pending request not found.', 404)
      await box.run('resources/notify-request-reviewed', [userId, reviewed.rows[0].id], client)
      await client.query('COMMIT')
      return json(response, 200, { request: reviewed.rows[0] })
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  if (request.method === 'POST' && path === '/api/lecturer/viewers') {
    if (!lecturer) throw fail('Lecturer access required.', 403)
    const input = await readJson(request, 100 * 1024 * 1024, 'Resource upload exceeds 100 MB.')
    if (!Number.isInteger(input.assignmentId) || !Number.isInteger(input.studentId))
      throw fail('Choose a valid student and group.')
    const owned = await box.run('resources/find-own-assignment', [input.assignmentId, userId])
    if (!owned.rowCount) throw fail('Assignment not found.', 404)
    const saved = await box.run('resources/add-viewer', [
      input.studentId,
      input.assignmentId,
      userId,
    ])
    if (!saved.rowCount) throw fail('Viewer already added or student not found.', 409)
    return json(response, 201, { id: saved.rows[0].id })
  }

  const viewer = /^\/api\/lecturer\/viewers\/(\d+)$/.exec(path)
  if (request.method === 'DELETE' && viewer) {
    if (!lecturer) throw fail('Lecturer access required.', 403)
    const result = await box.run('resources/remove-viewer', [Number(viewer[1]), userId])
    if (!result.rowCount) throw fail('Viewer not found.', 404)
    return json(response, 200, { ok: true })
  }

  if (request.method === 'GET' && path === '/api/resources') {
    if (!lecturer && !student) throw fail('Academic access required.', 403)
    const view = new URL(request.url, 'http://localhost').searchParams.get('view')
    if (view === 'student' && !student) throw fail('Student access required.', 403)
    if (view === 'lecturer' && !lecturer) throw fail('Lecturer access required.', 403)
    return json(response, 200, {
      resources: await listResources(userId, view === 'student' ? false : lecturer),
    })
  }

  const file = /^\/api\/resources\/files\/([a-f0-9-]{36})$/.exec(path)
  if (request.method === 'GET' && file) {
    if (!lecturer && !student) throw fail('Academic access required.', 403)
    const found = await box.run('resources/find-file-access', [userId, path, lecturer, student])
    if (!found.rowCount) throw fail('File not found.', 404)
    try {
      const data = await readFile(join(fileDirectory, file[1]))
      const name = found.rows[0].name.replace(/[\r\n"\\]/g, '_')
      const asciiName = name.replace(/[^\x20-\x7e]/g, '_')
      response.writeHead(200, {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(name)}`,
        'Content-Length': data.length,
        'Cache-Control': 'private, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
      })
      return response.end(data)
    } catch {
      throw fail('File not found.', 404)
    }
  }

  if (request.method === 'POST' && path === '/api/resources') {
    if (!lecturer) throw fail('Lecturer access required.', 403)
    const input = await readJson(request, 100 * 1024 * 1024, 'Resource upload exceeds 100 MB.')
    const title = typeof input.title === 'string' ? input.title.trim() : ''
    const description = typeof input.description === 'string' ? input.description.trim() : ''
    const subjectId = input.subjectId
    const assignmentIds = input.assignmentIds
    if (!title || title.length > 200 || description.length > 10_000 || !Number.isInteger(subjectId))
      throw fail('Enter a valid title and subject.')
    if (
      !Array.isArray(assignmentIds) ||
      !assignmentIds.length ||
      assignmentIds.some((id) => !Number.isInteger(id)) ||
      new Set(assignmentIds).size !== assignmentIds.length
    )
      throw fail('Choose valid groups.')
    const urls = urlsFromInput(input.urls)
    const files = filesFromInput(input.files)
    if (!urls.length && !files.length) throw fail('Add a URL or file.')
    const client = await pool.connect()
    const written = []
    let committed = false
    try {
      await client.query('BEGIN')
      const owned = await box.run(
        'resources/validate-assignments',
        [assignmentIds, userId, subjectId],
        client,
      )
      if (owned.rowCount !== assignmentIds.length)
        throw fail('Choose only subjects and groups you teach.', 403)
      const saved = await box.run(
        'resources/create-resource',
        [title, description || null, subjectId, userId],
        client,
      )
      const resourceId = saved.rows[0].resource_id
      for (const assignmentId of assignmentIds)
        await box.run('resources/add-resource-group', [resourceId, assignmentId], client)
      for (const [index, url] of urls.entries())
        await box.run('resources/add-resource-url', [resourceId, index, url], client)
      if (files.length) await mkdir(fileDirectory, { recursive: true })
      for (const [index, fileItem] of files.entries()) {
        const name = randomUUID()
        await writeFile(join(fileDirectory, name), fileItem.data, { flag: 'wx' })
        written.push(name)
        await box.run(
          'resources/add-resource-file',
          [resourceId, index, fileItem.name, `/api/resources/files/${name}`],
          client,
        )
      }
      await box.run('resources/notify-resource', [resourceId, 'course_material'], client)
      await client.query('COMMIT')
      committed = true
      const current = await listResources(userId, true)
      return json(response, 201, { resource: current.find((item) => item.id === resourceId) })
    } catch (error) {
      if (!committed) {
        await client.query('ROLLBACK')
        await Promise.all(written.map((name) => unlink(join(fileDirectory, name)).catch(() => {})))
      }
      throw error
    } finally {
      client.release()
    }
  }

  const resource = /^\/api\/resources\/(\d+)$/.exec(path)
  if (resource && request.method === 'DELETE') {
    if (!lecturer) throw fail('Lecturer access required.', 403)
    const result = await box.run('resources/soft-delete-own-resource', [
      Number(resource[1]),
      userId,
    ])
    if (!result.rowCount) throw fail('Resource not found.', 404)
    return json(response, 200, { ok: true })
  }

  if (resource && request.method === 'PATCH') {
    if (!lecturer) throw fail('Lecturer access required.', 403)
    const input = await readJson(request, 100 * 1024 * 1024, 'Resource upload exceeds 100 MB.')
    const title = typeof input.title === 'string' ? input.title.trim() : ''
    const description = typeof input.description === 'string' ? input.description.trim() : ''
    const assignmentIds = input.assignmentIds
    if (
      !title ||
      title.length > 200 ||
      description.length > 10_000 ||
      !Number.isInteger(input.subjectId)
    )
      throw fail('Enter a valid title and subject.')
    if (
      !Array.isArray(assignmentIds) ||
      !assignmentIds.length ||
      assignmentIds.some((id) => !Number.isInteger(id)) ||
      new Set(assignmentIds).size !== assignmentIds.length
    )
      throw fail('Choose valid groups.')
    const keepFileIds = input.keepFileIds
    if (
      !Array.isArray(keepFileIds) ||
      keepFileIds.some((id) => !Number.isInteger(id)) ||
      new Set(keepFileIds).size !== keepFileIds.length
    )
      throw fail('Choose valid existing files.')
    const urls = urlsFromInput(input.urls)
    const files = filesFromInput(input.files)
    if (!urls.length && !files.length && !keepFileIds.length) throw fail('Add a URL or file.')
    const resourceId = Number(resource[1])
    const client = await pool.connect()
    const written = []
    let removedFiles = []
    let committed = false
    try {
      await client.query('BEGIN')
      const owned = await box.run('resources/find-own-resource', [resourceId, userId], client)
      if (!owned.rowCount) throw fail('Resource not found.', 404)
      const assignments = await box.run(
        'resources/validate-assignments',
        [assignmentIds, userId, input.subjectId],
        client,
      )
      if (assignments.rowCount !== assignmentIds.length)
        throw fail('Choose only subjects and groups you teach.', 403)
      const existing = await box.run('resources/list-own-files', [resourceId], client)
      if (keepFileIds.some((id) => !existing.rows.some((file) => file.id === id)))
        throw fail('A selected file does not belong to this resource.', 403)
      removedFiles = existing.rows.filter((file) => !keepFileIds.includes(file.id))
      await box.run('resources/clear-resource-links', [resourceId], client)
      await box.run(
        'resources/update-own-resource',
        [resourceId, userId, title, description || null, input.subjectId],
        client,
      )
      for (const assignmentId of assignmentIds)
        await box.run('resources/add-resource-group', [resourceId, assignmentId], client)
      for (const [index, url] of urls.entries())
        await box.run('resources/add-resource-url', [resourceId, index, url], client)
      let position = 0
      for (const fileId of keepFileIds) {
        const file = existing.rows.find((item) => item.id === fileId)
        await box.run(
          'resources/add-resource-file',
          [resourceId, position++, file.name, file.url],
          client,
        )
      }
      if (files.length) await mkdir(fileDirectory, { recursive: true })
      for (const file of files) {
        const name = randomUUID()
        await writeFile(join(fileDirectory, name), file.data, { flag: 'wx' })
        written.push(name)
        await box.run(
          'resources/add-resource-file',
          [resourceId, position++, file.name, `/api/resources/files/${name}`],
          client,
        )
      }
      await box.run('resources/notify-resource', [resourceId, 'course_update'], client)
      await client.query('COMMIT')
      committed = true
      await Promise.all(
        removedFiles.map((file) => {
          const fileName = file.url.split('/').at(-1)
          return /^[a-f0-9-]{36}$/.test(fileName)
            ? unlink(join(fileDirectory, fileName)).catch(() => {})
            : Promise.resolve()
        }),
      )
      const current = await listResources(userId, true)
      return json(response, 200, { resource: current.find((item) => item.id === resourceId) })
    } catch (error) {
      if (!committed) {
        await client.query('ROLLBACK')
        await Promise.all(written.map((name) => unlink(join(fileDirectory, name)).catch(() => {})))
      }
      throw error
    } finally {
      client.release()
    }
  }

  const code = /^\/api\/lecturer\/assignments\/(\d+)\/code$/.exec(path)
  if (request.method === 'PUT' && code) {
    if (!lecturer) throw fail('Lecturer access required.', 403)
    const input = await readJson(request, 100 * 1024 * 1024, 'Resource upload exceeds 100 MB.')
    const value = typeof input.code === 'string' ? input.code.trim().toUpperCase() : ''
    if (value.length > 50) throw fail('Code is too long.')
    try {
      const result = await box.run('resources/update-own-code', [
        value || null,
        Number(code[1]),
        userId,
      ])
      if (!result.rowCount) throw fail('Assignment not found.', 404)
      return json(response, 200, { assignment: result.rows[0] })
    } catch (error) {
      if (error.code === '23505') throw fail('This code is already in use.', 409)
      throw error
    }
  }
}
