export async function readAccountResponse(response) {
  const body = await response.text()

  try {
    return JSON.parse(body)
  } catch {
    throw new Error('The account service is temporarily unavailable. Please try again shortly.')
  }
}

export async function adminRequest(path, method = 'GET', body) {
  const response = await fetch(`/api/admin/${path}`, {
    method,
    credentials: 'same-origin',
    ...(body === undefined
      ? {}
      : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  })
  const data = await readAccountResponse(response)
  if (!response.ok) throw new Error(data.error || 'Admin request failed.')
  return data
}

export async function uploadProfilePhoto(dataUrl) {
  const response = await fetch('/api/me/avatar', {
    method: 'PUT',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dataUrl }),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Could not update your profile picture.')
  return data.avatarUrl
}
