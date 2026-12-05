export async function fetchChatSnapshot(readChatId, signal, focusChatId) {
  const response = await fetch(focusChatId ? `/api/chats?focus=${focusChatId}` : '/api/chats', {
    signal,
  })
  if (!response.ok) throw new Error('Could not load chats.')
  const { chats } = await response.json()
  const messageIds = chats.flatMap((chat) =>
    chat.messages
      .filter(
        (message) =>
          message.sender === 'them' &&
          (message.needsDelivery || (message.unread && chat.serverId === readChatId)),
      )
      .map((message) => Number(message.id.slice('db-message-'.length))),
  )
  for (let index = 0; index < messageIds.length; index += 1000) {
    const receipt = await fetch('/api/chats/receipts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ readChatId, messageIds: messageIds.slice(index, index + 1000) }),
      signal,
    })
    if (!receipt.ok) throw new Error('Could not update message receipts.')
  }
  return chats.map((chat) =>
    chat.serverId === readChatId ? { ...chat, unread: false, unreadCount: 0 } : chat,
  )
}
