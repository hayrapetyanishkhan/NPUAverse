async function getRegistration() {
  if (!window.isSecureContext || !('serviceWorker' in navigator) || !('PushManager' in window)) {
    throw new Error('Browser push requires a supported browser and a secure page.')
  }
  await navigator.serviceWorker.register('/push-worker.js')
  return navigator.serviceWorker.ready
}

async function updateSubscription(method, payload) {
  const response = await fetch('/api/push/subscription', {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data.error || 'Could not update browser push.')
  }
}

export async function enableBrowserPush() {
  if (!('Notification' in window) || !window.isSecureContext) {
    throw new Error('Browser push is unavailable here.')
  }
  const permission =
    Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()
  if (permission !== 'granted') {
    throw new Error('Allow notifications in your browser to enable push.')
  }

  const response = await fetch('/api/push/config')
  const { publicKey } = response.ok ? await response.json() : {}
  if (!publicKey) throw new Error('Browser push is not configured on the server.')

  const registration = await getRegistration()
  let subscription = await registration.pushManager.getSubscription()
  const decodedKey = Uint8Array.from(
    atob(publicKey.replace(/-/g, '+').replace(/_/g, '/')),
    (character) => character.charCodeAt(0),
  )
  if (
    subscription &&
    new Uint8Array(subscription.options.applicationServerKey).some(
      (byte, index) => byte !== decodedKey[index],
    )
  ) {
    await subscription.unsubscribe()
    subscription = null
  }
  subscription ??= await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: decodedKey,
  })
  await updateSubscription('PUT', {
    ...subscription.toJSON(),
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  })
  await closePushNotifications()
}

export async function closePushNotifications() {
  const registration = await navigator.serviceWorker?.getRegistration()
  const notices = await registration?.getNotifications()
  notices?.forEach((notice) => notice.close())
}

export async function disableBrowserPush() {
  const registration = await navigator.serviceWorker?.getRegistration()
  const subscription = await registration?.pushManager?.getSubscription()
  if (!subscription) return
  await updateSubscription('DELETE', { endpoint: subscription.endpoint })
  await subscription.unsubscribe()
  await closePushNotifications()
}

export async function browserPushEnabled() {
  const registration = await navigator.serviceWorker?.getRegistration()
  return Boolean(await registration?.pushManager?.getSubscription())
}
