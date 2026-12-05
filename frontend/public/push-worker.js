/* global clients */
self.addEventListener('push', (event) => {
  if (!event.data) return
  const data = event.data.json()
  event.waitUntil(
    self.registration.showNotification('NPUAverse', {
      body: 'You have a new notification.',
      icon: '/assets/images/Polytech_Logo.png',
      tag: 'npuaverse-' + data.id,
      data: { id: data.id },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL('/', self.location.origin)
  const id = event.notification.data?.id
  if (Number.isSafeInteger(id) && id > 0) url.searchParams.set('notification', id)
  event.waitUntil(clients.openWindow(url.href))
})
