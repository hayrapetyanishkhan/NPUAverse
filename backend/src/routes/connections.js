import { httpError as fail, readJson, sendJson as json } from '../http/json.js'
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { box } from '../db/box.js'
import { pool } from '../db/pool.js'
import { currentUser } from '../services/current-user.js'
import { listPosts } from './posts.js'

const chatFileDirectory = fileURLToPath(new URL('../../uploads/chats/', import.meta.url))
const maxChatFileBytes = 20 * 1024 * 1024
const connectionState = (row, userId) =>
  !row
    ? 'connect'
    : row.connection_status === 'accepted'
      ? 'connected'
      : row.connection_status === 'pending'
        ? row.requester_user_id === userId
          ? 'request_sent'
          : 'accept_request'
        : 'connect'
const callDuration = (totalSeconds) => {
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const shortTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  return hours ? `${hours}:${shortTime}` : shortTime
}
async function recommendationRows(userId) {
  const result = await box.run('connections/list-recommendations', [userId])
  return result.rows.map((row) => ({
    id: row.id,
    name: row.name || '',
    surname: row.surname || '',
    email: row.email,
    avatar:
      row.avatar ||
      (row.role === 'Lecturer' ? '/assets/images/professor.png' : '/assets/images/student.png'),
    role: row.role,
    groupName: row.groupName,
    department: row.department,
    connectionId: row.connectionId,
    connectionState: connectionState(row.connectionId ? row : null, userId),
  }))
}
async function privateChat(client, userId, recipientId) {
  const existing = await box.run('connections/find-private-chat', [userId, recipientId], client)
  if (existing.rowCount) {
    const chatId = existing.rows[0].chat_id
    await box.run('connections/show-chat', [chatId, userId], client)
    return chatId
  }
  const created = await box.run('connections/create-private-chat', [userId], client)
  const chatId = created.rows[0].chat_id
  await box.run('connections/add-chat-participants', [chatId, userId, recipientId], client)
  return chatId
}
async function chatContacts(userId) {
  const result = await box.run('connections/list-share-contacts', [userId])
  return result.rows
}
async function ensureNotBlocked(userId, otherId) {
  const result = await box.run('profile/is-blocked', [userId, otherId])
  if (result.rowCount) throw fail('This user cannot be contacted.', 403)
}
function groupById(rows, key) {
  const grouped = new Map()
  for (const row of rows) {
    const id = row[key]
    const bucket = grouped.get(id)
    if (bucket) bucket.push(row)
    else grouped.set(id, [row])
  }
  return grouped
}

async function chatList(userId, focusChatId) {
  const [privateChats, groupChats, presence] = await Promise.all([
    box.run('connections/list-private-chats', [userId, focusChatId]),
    box.run('connections/list-group-chats', [userId, focusChatId]),
    box.run('connections/list-private-presence', [userId]),
  ])
  const onlineByUser = new Map(presence.rows.map((row) => [row.id, row.online]))
  const rows = [
    ...privateChats.rows.map((chat) => ({ ...chat, isGroup: false })),
    ...groupChats.rows.map((chat) => ({ ...chat, isGroup: true })),
  ].sort((a, b) => b.id - a.id)
  if (!rows.length) return []
  const ids = rows.map((row) => row.id)
  const messages = await box.run('connections/list-chat-messages', [ids, userId])
  const reactions = messages.rowCount
    ? (
        await box.run('connections/list-message-reactions', [
          messages.rows.map((message) => message.id),
          userId,
        ])
      ).rows
    : []
  const members = groupChats.rowCount
    ? (await box.run('connections/list-group-members', [groupChats.rows.map((chat) => chat.id)]))
        .rows
    : []
  const messagesByChat = groupById(messages.rows, 'chatId')
  const membersByChat = groupById(members, 'chatId')
  const reactionsByMessage = groupById(reactions, 'messageId')

  return rows.map((chat) => {
    const own = messagesByChat.get(chat.id) || []
    const latest = own.at(-1)
    const unreadCount = own.filter((message) => message.unread).length
    return {
      id: `db-${chat.id}`,
      serverId: chat.id,
      unread: unreadCount > 0,
      unreadCount,
      pinned: chat.pinned,
      archived: chat.archived,
      muted: chat.muted,
      read: latest?.seen === true,
      delivered: latest?.delivered === true,
      sent: latest?.senderId === userId,
      isGroup: chat.isGroup,
      subjectChat: chat.isGroup && chat.subjectChat,
      canManageMembers: chat.isGroup && !chat.subjectChat && chat.createdByUserId === userId,
      canDeleteGroup: chat.isGroup && !chat.subjectChat && chat.createdByUserId === userId,
      recipientUserId: chat.recipientUserId,
      online: !chat.isGroup && onlineByUser.get(chat.recipientUserId) === true,
      name: chat.name || chat.email,
      email: chat.email,
      role: chat.role,
      groupName: chat.groupName,
      avatar: chat.isGroup
        ? '/assets/images/Polytech_Logo.png'
        : chat.avatar || '/assets/images/student.png',
      members: membersByChat.get(chat.id) || [],
      lastMessage:
        latest?.messageKind === 'call'
          ? `${latest.senderId === userId ? 'Outgoing' : 'Incoming'} ${latest.callType === 'video' ? 'Video' : 'Voice'} Call ended · ${callDuration(latest.callDurationSeconds)}`
          : latest?.text || latest?.mediaName || '',
      time: latest
        ? new Date(latest.timestamp).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })
        : '',
      messages: own.map((message) => ({
        id: `db-message-${message.id}`,
        sender: message.senderId === userId ? 'me' : 'them',
        senderId: message.senderId,
        senderName: message.senderName || message.senderId.toString(),
        senderAvatar: message.senderAvatar || '/assets/images/student.png',
        text: message.text,
        reactions: (reactionsByMessage.get(message.id) || []).map((reaction) => ({
          emoji: reaction.emoji,
          count: reaction.count,
          reactedByMe: reaction.reactedByMe,
        })),
        call:
          message.messageKind === 'call'
            ? { type: message.callType, durationSeconds: message.callDurationSeconds }
            : null,
        mediaUrl: message.mediaUrl ? `/api/chats/files/${message.id}` : null,
        mediaName: message.mediaName,
        mediaType: message.mediaType,
        timestamp: message.timestamp,
        status:
          message.senderId !== userId
            ? null
            : message.seen
              ? 'read'
              : message.delivered
                ? 'delivered'
                : 'sent',
        unread: message.unread,
        needsDelivery: message.needsDelivery,
        sharedPost:
          message.postId && message.postAuthor
            ? {
                id: message.postId,
                author: message.postAuthor,
                text: message.postText || '',
                image: message.postImage,
                isAnnouncement: message.postType === 'announcement',
                audience: message.postVisibility === 'public' ? 'Anyone' : 'Group',
              }
            : null,
      })),
    }
  })
}
export async function connections(request, response, path) {
  const user = await currentUser(request)
  if (!user)
    return json(response, 401, {
      error: 'Sign in to continue.',
    })
  const userId = user.user_id
  if (request.method === 'POST' && path === '/api/chats/receipts') {
    const { messageIds, readChatId = null } = await readJson(request)
    if (
      !Array.isArray(messageIds) ||
      messageIds.length > 1000 ||
      messageIds.some((id) => !Number.isInteger(id) || id < 1 || id > 2147483647) ||
      (readChatId !== null &&
        (!Number.isInteger(readChatId) || readChatId < 1 || readChatId > 2147483647))
    ) {
      throw fail('Invalid message receipts.')
    }
    if (messageIds.length)
      await box.run('connections/acknowledge-messages', [userId, readChatId, messageIds])
    return json(response, 200, { ok: true })
  }

  const chatPreferences = /^\/api\/chats\/(\d+)\/preferences$/.exec(path)
  if (request.method === 'PATCH' && chatPreferences) {
    const preferences = await readJson(request)
    const entries = Object.entries(preferences)
    if (
      !entries.length ||
      entries.some(
        ([key, value]) =>
          !['pinned', 'archived', 'muted'].includes(key) || typeof value !== 'boolean',
      )
    )
      throw fail('Invalid chat preferences.')
    const result = await box.run('connections/update-chat-preferences', [
      Number(chatPreferences[1]),
      userId,
      preferences.pinned ?? null,
      preferences.archived ?? null,
      preferences.muted ?? null,
    ])
    if (!result.rowCount) throw fail('Chat not found.', 404)
    return json(response, 200, { preferences: result.rows[0] })
  }

  if (request.method === 'GET' && path === '/api/connections/overview') {
    const [accepted, incoming] = await Promise.all([
      box.run('connections/list-accepted', [userId]),
      box.run('connections/list-incoming', [userId]),
    ])
    return json(response, 200, {
      connectionCount: accepted.rowCount,
      connections: accepted.rows,
      incomingRequests: incoming.rows,
    })
  }
  const profile = /^\/api\/connections\/profile\/(\d+)$/.exec(path)
  if (request.method === 'GET' && profile) {
    const result = await box.run('connections/get-profile', [userId, Number(profile[1])])
    if (!result.rowCount) throw fail('User not found.', 404)
    const row = result.rows[0]
    return json(response, 200, {
      profile: {
        id: row.id,
        name: row.name || '',
        surname: row.surname || '',
        email: row.email,
        avatar:
          row.avatar ||
          (row.role === 'Lecturer' ? '/assets/images/professor.png' : '/assets/images/student.png'),
        groupName: row.groupName,
        department: row.department,
        role: row.role,
        connectionCount: row.connectionCount,
        connectionId: row.connectionId,
        connectionState:
          row.id === userId ? null : connectionState(row.connectionId ? row : null, userId),
      },
    })
  }
  const profileActivity = /^\/api\/connections\/profile\/(\d+)\/activity$/.exec(path)
  if (request.method === 'GET' && profileActivity) {
    const profileUserId = Number(profileActivity[1])
    const visible = await box.run('connections/get-profile', [userId, profileUserId])
    if (!visible.rowCount) throw fail('User not found.', 404)
    return json(response, 200, {
      posts: await listPosts(userId, null, false, profileUserId),
    })
  }
  if (request.method === 'GET' && path === '/api/people/recommendations')
    return json(response, 200, {
      people: await recommendationRows(userId),
    })
  if (request.method === 'GET' && path === '/api/people/search') {
    const query = new URL(request.url, 'http://localhost').searchParams.get('q')?.trim() || ''
    if (!query || query.length > 80) return json(response, 200, { people: [] })
    const result = await box.run('connections/search-public-people', [userId, query])
    return json(response, 200, { people: result.rows })
  }
  if (request.method === 'GET' && path === '/api/share/contacts')
    return json(response, 200, {
      contacts: await chatContacts(userId),
    })
  if (request.method === 'GET' && path === '/api/chats') {
    const focus = Number(new URL(request.url, 'http://localhost').searchParams.get('focus'))
    const focusChatId = Number.isInteger(focus) && focus > 0 && focus <= 2147483647 ? focus : null
    return json(response, 200, { chats: await chatList(userId, focusChatId) })
  }
  if (request.method === 'POST' && path === '/api/chats/groups') {
    if (!user.roles.some((role) => role === 'student' || role === 'lecturer'))
      throw fail('This account cannot create a group chat.', 403)
    const { name, memberIds } = await readJson(request)
    const groupName = typeof name === 'string' ? name.trim() : ''
    if (!groupName || groupName.length > 100)
      throw fail('Enter a group name of up to 100 characters.')
    if (
      !Array.isArray(memberIds) ||
      memberIds.length < 1 ||
      memberIds.length > 49 ||
      memberIds.some((id) => !Number.isSafeInteger(id) || id < 1 || id === userId) ||
      new Set(memberIds).size !== memberIds.length
    )
      throw fail('Choose 1 to 49 different people for the group.')
    for (const memberId of memberIds) {
      const eligible = await box.run('connections/search-chat-people', [userId, '', memberId])
      if (!eligible.rowCount) throw fail('Choose connections, contacts, or group members.', 403)
    }
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const created = await box.run('connections/create-group-chat', [groupName, userId], client)
      const chatId = created.rows[0].chat_id
      for (const memberId of [userId, ...memberIds])
        await box.run('connections/add-group-member', [chatId, memberId], client)
      await client.query('COMMIT')
      return json(response, 201, { chatId: `db-${chatId}` })
    } catch (cause) {
      await client.query('ROLLBACK')
      throw cause
    } finally {
      client.release()
    }
  }
  const groupMember = /^\/api\/chats\/(\d+)\/members(?:\/(\d+))?$/.exec(path)
  if (groupMember && (request.method === 'POST' || request.method === 'DELETE')) {
    const chatId = Number(groupMember[1])
    const manageable = await box.run('connections/find-manageable-group', [chatId, userId])
    if (!manageable.rowCount) throw fail('Group chat not found or cannot be managed.', 403)
    if (request.method === 'POST' && !groupMember[2]) {
      const { userId: memberId } = await readJson(request)
      if (!Number.isSafeInteger(memberId) || memberId < 1 || memberId === userId)
        throw fail('Choose another person.')
      const eligible = await box.run('connections/search-chat-people', [userId, '', memberId])
      if (!eligible.rowCount) throw fail('Choose a connection, contact, or group member.', 403)
      const added = await box.run('connections/add-group-member', [chatId, memberId])
      if (!added.rowCount) throw fail('This person is already in the group.', 409)
      return json(response, 201, { ok: true })
    }
    if (request.method === 'DELETE' && groupMember[2]) {
      const memberId = Number(groupMember[2])
      if (memberId === userId) throw fail('The group creator cannot be removed.', 403)
      const removed = await box.run('connections/remove-group-member', [chatId, memberId])
      if (!removed.rowCount) throw fail('Group member not found.', 404)
      return json(response, 200, { ok: true })
    }
  }
  const chat = /^\/api\/chats\/(\d+)$/.exec(path)
  if (request.method === 'DELETE' && chat) {
    const result = await box.run('connections/hide-chat', [Number(chat[1]), userId])
    if (!result.rowCount) throw fail('Chat not found.', 404)
    return json(response, 200, { ok: true })
  }
  const leaveGroup = /^\/api\/chats\/(\d+)\/leave$/.exec(path)
  if (request.method === 'POST' && leaveGroup) {
    const chatId = Number(leaveGroup[1])
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const group = await box.run('connections/get-group-for-exit', [chatId, userId], client)
      if (!group.rowCount) throw fail('Group not found.', 404)
      if (group.rows[0].created_by_user_id === userId && !group.rows[0].group_subject_id) {
        const members = await box.run('connections/list-chat-participants', [chatId], client)
        const successor = members.rows.find((member) => member.user_id !== userId)
        if (!successor) throw fail('Add another member before leaving, or delete this group.')
        await box.run(
          'connections/transfer-group-owner',
          [chatId, successor.user_id, userId],
          client,
        )
      }
      await box.run('connections/leave-group', [chatId, userId], client)
      await client.query('COMMIT')
      return json(response, 200, { ok: true })
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }
  const deleteGroup = /^\/api\/chats\/(\d+)\/group$/.exec(path)
  if (request.method === 'DELETE' && deleteGroup) {
    const chatId = Number(deleteGroup[1])
    const client = await pool.connect()
    let files
    try {
      await client.query('BEGIN')
      const group = await box.run('connections/get-group-for-exit', [chatId, userId], client)
      if (
        !group.rowCount ||
        group.rows[0].group_subject_id ||
        group.rows[0].created_by_user_id !== userId
      )
        throw fail('Group not found or cannot be deleted.', 403)
      files = await box.run('connections/list-group-files', [chatId], client)
      await box.run('connections/delete-group-messages', [chatId], client)
      await box.run('connections/delete-owned-group', [chatId, userId], client)
      await client.query('COMMIT')
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
    for (const file of files.rows)
      if (/^[0-9a-f-]{36}$/.test(file.media_url))
        await unlink(join(chatFileDirectory, file.media_url)).catch(() => {})
    return json(response, 200, { ok: true })
  }
  const restoreChat = /^\/api\/chats\/(\d+)\/restore$/.exec(path)
  if (request.method === 'POST' && restoreChat) {
    const result = await box.run('connections/show-chat', [Number(restoreChat[1]), userId])
    if (!result.rowCount) throw fail('Chat not found.', 404)
    return json(response, 200, { ok: true })
  }
  if (request.method === 'GET' && path === '/api/chats/search') {
    const query = new URL(request.url, 'http://localhost').searchParams.get('q')?.trim() || ''
    const [people, groups] = await Promise.all([
      box.run('connections/search-chat-people', [userId, query, null]),
      box.run('connections/search-chat-groups', [userId, query]),
    ])
    return json(response, 200, {
      results: [
        ...people.rows.map((person) => ({ ...person, type: 'user' })),
        ...groups.rows.map((group) => ({
          ...group,
          avatar: '/assets/images/Polytech_Logo.png',
          category: 'Existing Groups',
          type: 'group',
        })),
      ],
    })
  }
  if (request.method === 'POST' && path === '/api/chats/private') {
    const { recipientUserId } = await readJson(request)
    if (!Number.isInteger(recipientUserId) || recipientUserId === userId)
      throw fail('Choose another user.')
    await ensureNotBlocked(userId, recipientUserId)
    const eligible = await box.run('connections/search-chat-people', [userId, '', recipientUserId])
    if (!eligible.rows.some((person) => person.id === recipientUserId))
      throw fail('Choose a connection, frequent contact, or group member.', 403)
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      await box.run('connections/lock-user-pair', [userId, recipientUserId], client)
      const chatId = await privateChat(client, userId, recipientUserId)
      await client.query('COMMIT')
      return json(response, 200, { chatId: `db-${chatId}` })
    } catch (cause) {
      await client.query('ROLLBACK')
      throw cause
    } finally {
      client.release()
    }
  }
  if (request.method === 'POST' && path === '/api/connections/requests') {
    if (!user.roles.some((role) => role === 'student' || role === 'lecturer'))
      throw fail('This account does not have a public profile.', 403)
    const { targetUserId } = await readJson(request)
    if (!Number.isInteger(targetUserId) || targetUserId === userId)
      throw fail('Choose another user.')
    await ensureNotBlocked(userId, targetUserId)
    const target = await box.run('connections/find-connectable-user', [targetUserId])
    if (!target.rowCount) throw fail('User not found.', 404)
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      await box.run('connections/lock-user-pair', [userId, targetUserId], client)
      const existing = await box.run('connections/find-connection', [userId, targetUserId], client)
      if (existing.rowCount && existing.rows[0].connection_status !== 'rejected') {
        await client.query('COMMIT')
        return json(response, 200, {
          state: connectionState(existing.rows[0], userId),
          connectionId: existing.rows[0].connection_id,
        })
      }
      const saved = existing.rowCount
        ? await box.run(
            'connections/renew-connection-request',
            [userId, targetUserId, existing.rows[0].connection_id],
            client,
          )
        : await box.run('connections/create-connection-request', [userId, targetUserId], client)
      await box.run(
        'connections/notify-connection-request',
        [
          targetUserId,
          userId,
          `${user.first_name || ''} ${user.last_name || ''} sent you a connection request`.trim(),
          saved.rows[0].connection_id,
        ],
        client,
      )
      await client.query('COMMIT')
      return json(response, 201, {
        state: 'request_sent',
        connectionId: saved.rows[0].connection_id,
      })
    } catch (cause) {
      await client.query('ROLLBACK')
      throw cause
    } finally {
      client.release()
    }
  }
  const cancelRequest = /^\/api\/connections\/requests\/(\d+)$/.exec(path)
  if (request.method === 'DELETE' && cancelRequest) {
    const connectionId = Number(cancelRequest[1])
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const pending = await box.run(
        'connections/lock-pending-request',
        [connectionId, userId],
        client,
      )
      if (!pending.rowCount) throw fail('Pending request not found.', 404)
      await box.run('connections/delete-request-notification', [connectionId], client)
      await box.run('connections/delete-pending-request', [connectionId, userId], client)
      await client.query('COMMIT')
      return json(response, 200, { state: 'connect' })
    } catch (cause) {
      await client.query('ROLLBACK')
      throw cause
    } finally {
      client.release()
    }
  }
  const accept = /^\/api\/connections\/(\d+)\/accept$/.exec(path)
  if (request.method === 'POST' && accept) {
    const result = await box.run('connections/accept-connection-request', [
      Number(accept[1]),
      userId,
    ])
    if (!result.rowCount) throw fail('Connection request not found.', 404)
    await box.run('connections/notify-connection-accepted', [
      result.rows[0].requester_user_id,
      userId,
      `${user.first_name || ''} ${user.last_name || ''} accepted your connection request`.trim(),
      result.rows[0].connection_id,
    ])
    return json(response, 200, {
      state: 'connected',
    })
  }
  const remove = /^\/api\/connections\/users\/(\d+)$/.exec(path)
  if (request.method === 'DELETE' && remove) {
    const otherUserId = Number(remove[1])
    if (otherUserId === userId) throw fail('Choose another user.')
    const result = await box.run('connections/delete-accepted', [userId, otherUserId])
    if (!result.rowCount) throw fail('Connection not found.', 404)
    return json(response, 200, { state: 'connect' })
  }
  const share = /^\/api\/posts\/(\d+)\/share$/.exec(path)
  if (request.method === 'POST' && share) {
    const postId = Number(share[1])
    const { recipientUserId } = await readJson(request)
    if (!Number.isInteger(recipientUserId) || recipientUserId === userId)
      throw fail('Choose a contact.')
    await ensureNotBlocked(userId, recipientUserId)
    const contacts = await chatContacts(userId)
    if (!contacts.some((contact) => contact.id === recipientUserId))
      throw fail('Choose an existing connection or chat contact.', 403)
    const post = (await listPosts(userId, postId))[0]
    if (!post || !(await listPosts(recipientUserId, postId)).length)
      throw fail('This post is not available to the selected recipient.', 403)
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      await box.run('connections/lock-user-pair', [userId, recipientUserId], client)
      const chatId = await privateChat(client, userId, recipientUserId)
      const summary =
        post.content === 'announcement'
          ? 'Shared an announcement'
          : post.content === 'quiz'
            ? 'Shared a quiz'
            : 'Shared a post'
      await box.run(
        'connections/create-shared-post-message',
        [chatId, userId, summary, postId],
        client,
      )
      await box.run('connections/show-chat-after-message', [chatId], client)
      await client.query('COMMIT')
      return json(response, 201, {
        chatId: `db-${chatId}`,
      })
    } catch (cause) {
      await client.query('ROLLBACK')
      throw cause
    } finally {
      client.release()
    }
  }
  const chatMessage = /^\/api\/chats\/(\d+)\/messages$/.exec(path)
  const messageReaction = /^\/api\/chats\/(\d+)\/messages\/(\d+)\/reaction$/.exec(path)
  if (messageReaction && (request.method === 'PUT' || request.method === 'DELETE')) {
    const chatId = Number(messageReaction[1])
    const messageId = Number(messageReaction[2])
    const visible = await box.run('connections/find-reactable-message', [chatId, messageId, userId])
    if (!visible.rowCount) throw fail('Message not found.', 404)
    const participants = await box.run('connections/list-chat-participants', [chatId])
    if (participants.rows[0]?.chat_type === 'private') {
      const other = participants.rows.find((row) => row.user_id !== userId)
      await ensureNotBlocked(userId, other.user_id)
    }
    if (request.method === 'PUT') {
      const { emoji } = await readJson(request)
      if (!['👍', '❤️', '😂', '😮', '😢'].includes(emoji)) throw fail('Choose a reaction.')
      await box.run('connections/upsert-message-reaction', [messageId, userId, emoji])
    } else {
      await box.run('connections/delete-message-reaction', [messageId, userId])
    }
    const result = await box.run('connections/list-message-reactions', [[messageId], userId])
    return json(response, 200, {
      reactions: result.rows.map(({ emoji, count, reactedByMe }) => ({
        emoji,
        count,
        reactedByMe,
      })),
    })
  }
  if (request.method === 'GET' && path === '/api/chats/presence') {
    const result = await box.run('connections/list-private-presence', [userId])
    return json(response, 200, { users: result.rows })
  }
  const callHistory = /^\/api\/chats\/(\d+)\/calls$/.exec(path)
  if (request.method === 'POST' && callHistory) {
    const { type, durationSeconds } = await readJson(request)
    if (
      !['audio', 'video'].includes(type) ||
      !Number.isInteger(durationSeconds) ||
      durationSeconds < 0 ||
      durationSeconds > 86400
    )
      throw fail('Invalid call details.')

    const chatId = Number(callHistory[1])
    const participants = await box.run('connections/list-chat-participants', [chatId])
    if (!participants.rows.some((row) => row.user_id === userId)) throw fail('Chat not found.', 404)
    if (participants.rows[0].chat_type === 'private') {
      const other = participants.rows.find((row) => row.user_id !== userId)
      await ensureNotBlocked(userId, other.user_id)
    }

    const label = `${type === 'video' ? 'Video' : 'Voice'} call ended`
    const saved = await box.run('connections/create-call-message', [
      chatId,
      userId,
      label,
      type,
      durationSeconds,
    ])
    await box.run('connections/show-chat-after-message', [chatId])

    return json(response, 201, {
      message: {
        id: `db-message-${saved.rows[0].message_id}`,
        sender: 'me',
        senderId: userId,
        text: label,
        call: { type, durationSeconds },
        timestamp: saved.rows[0].sent_at_utc,
      },
    })
  }
  if (request.method === 'POST' && chatMessage) {
    const { text, file } = await readJson(request, 28 * 1024 * 1024)
    const content = typeof text === 'string' ? text.trim() : ''
    if (content.length > 4000 || (!content && !file))
      throw fail('Write a message or attach a file (up to 4,000 characters).')
    const chatId = Number(chatMessage[1])
    const participants = await box.run('connections/list-chat-participants', [chatId])
    if (!participants.rows.some((row) => row.user_id === userId)) throw fail('Chat not found.', 404)
    if (participants.rows[0].chat_type === 'private') {
      const other = participants.rows.find((row) => row.user_id !== userId)
      await ensureNotBlocked(userId, other.user_id)
    }
    let mediaName = null
    let mediaType = null
    let storedName = null
    let saved
    if (file) {
      mediaName = typeof file.name === 'string' ? file.name.trim() : ''
      mediaType = typeof file.type === 'string' ? file.type.toLowerCase() : ''
      const match =
        typeof file.dataUrl === 'string'
          ? /^data:([^;,]+);base64,([a-zA-Z0-9+/=]+)$/.exec(file.dataUrl)
          : null
      if (
        !mediaName ||
        mediaName.length > 255 ||
        !match ||
        match[1].toLowerCase() !== mediaType ||
        !/^[\w.+-]+\/[\w.+-]+$/.test(mediaType)
      )
        throw fail('Choose a valid file.')
      const bytes = Buffer.from(match[2], 'base64')
      if (!bytes.length || bytes.length > maxChatFileBytes)
        throw fail('Attach a file under 20 MB.', 413)
      storedName = randomUUID()
      await mkdir(chatFileDirectory, { recursive: true })
      await writeFile(join(chatFileDirectory, storedName), bytes, { flag: 'wx' })
    }
    try {
      saved = storedName
        ? await box.run('connections/create-media-message', [
            chatId,
            userId,
            content || null,
            storedName,
            mediaName,
            mediaType,
          ])
        : await box.run('connections/create-chat-message', [chatId, userId, content])
    } catch (error) {
      if (storedName) await unlink(join(chatFileDirectory, storedName)).catch(() => {})
      throw error
    }
    await box.run('connections/show-chat-after-message', [chatId])
    return json(response, 201, {
      message: {
        id: `db-message-${saved.rows[0].message_id}`,
        sender: 'me',
        senderId: userId,
        senderName: `${user.first_name || ''} ${user.last_name || ''}`.trim(),
        senderAvatar:
          user.avatar_url ||
          (user.roles.includes('lecturer')
            ? '/assets/images/professor.png'
            : user.roles.includes('student')
              ? '/assets/images/student.png'
              : '/assets/images/costumer-service.png'),
        text: content,
        mediaUrl: storedName ? `/api/chats/files/${saved.rows[0].message_id}` : null,
        mediaName,
        mediaType,
        timestamp: saved.rows[0].sent_at_utc,
        status: 'sent',
      },
    })
  }
  const chatFile = /^\/api\/chats\/files\/(\d+)$/.exec(path)
  if (request.method === 'GET' && chatFile) {
    const result = await box.run('connections/get-chat-file', [Number(chatFile[1]), userId])
    if (!result.rowCount) throw fail('File not found.', 404)
    const { media_url: storedName, media_name: name, media_type: type } = result.rows[0]
    if (!/^[0-9a-f-]{36}$/.test(storedName)) throw fail('File not found.', 404)
    let bytes
    try {
      bytes = await readFile(join(chatFileDirectory, storedName))
    } catch {
      throw fail('File not found.', 404)
    }
    const inline =
      /^(image\/(jpeg|png|gif|webp)|video\/(mp4|webm)|audio\/(mpeg|ogg|wav|webm))$/.test(type)
    response.writeHead(200, {
      'Content-Type': type,
      'Content-Length': bytes.length,
      'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(name)}`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    })
    response.end(bytes)
  }
}
