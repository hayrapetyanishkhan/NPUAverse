import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import './GroupChatDialog.css'

async function sendJson(path, method, body) {
  const response = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Could not update the group chat.')
  return data
}

export default function GroupChatDialog({ chat, onClose, onSaved }) {
  const creating = !chat
  const [name, setName] = useState('')
  const [query, setQuery] = useState('')
  const [people, setPeople] = useState([])
  const [selected, setSelected] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === 'Escape' && !busy) onClose()
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [busy, onClose])

  useEffect(() => {
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      setLoading(true)
      fetch(`/api/chats/search?q=${encodeURIComponent(query.trim())}`, {
        credentials: 'same-origin',
        signal: controller.signal,
      })
        .then(async (response) => {
          const data = await response.json()
          if (!response.ok) throw new Error(data.error || 'Could not find people.')
          return data.results
        })
        .then((results) => {
          setPeople(
            results.filter(
              (person) =>
                person.type === 'user' && !chat?.members.some((member) => member.id === person.id),
            ),
          )
          setError('')
        })
        .catch((cause) => {
          if (cause.name !== 'AbortError') setError(cause.message)
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false)
        })
    }, 150)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [query, chat])

  async function submit(event) {
    event.preventDefault()
    if (!selected.length || (creating && !name.trim()) || busy) return
    setBusy(true)
    setError('')
    try {
      if (creating) {
        const data = await sendJson('/api/chats/groups', 'POST', {
          name: name.trim(),
          memberIds: selected.map((person) => person.id),
        })
        await onSaved(data.chatId)
      } else {
        await sendJson(`/api/chats/${chat.serverId}/members`, 'POST', {
          userId: selected[0].id,
        })
        await onSaved(chat.id)
      }
      onClose()
    } catch (cause) {
      setError(cause.message)
    } finally {
      setBusy(false)
    }
  }

  function togglePerson(person) {
    setSelected((current) => {
      if (current.some((item) => item.id === person.id))
        return current.filter((item) => item.id !== person.id)
      if (!creating) return [person]
      return current.length < 49 ? [...current, person] : current
    })
  }

  return createPortal(
    <div
      className="group-chat-dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose()
      }}
    >
      <form
        className="group-chat-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="group-chat-dialog-title"
        onSubmit={submit}
      >
        <header>
          <h2 id="group-chat-dialog-title">
            {creating ? 'Create group chat' : 'Add group member'}
          </h2>
          <button type="button" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </header>
        {creating && (
          <label className="group-chat-dialog-label">
            Group name
            <input
              autoFocus
              maxLength={100}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Group name"
            />
          </label>
        )}
        <label className="group-chat-dialog-label">
          {creating ? 'Add people' : 'Find a person'}
          <input
            type="search"
            autoFocus={!creating}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search connections and group members"
          />
        </label>
        {selected.length > 0 && (
          <div className="group-chat-selected" aria-label="Selected people">
            {selected.map((person) => (
              <button
                key={person.id}
                type="button"
                onClick={() => togglePerson(person)}
                aria-label={`Remove ${person.name} from selection`}
              >
                {person.name} <span aria-hidden="true">×</span>
              </button>
            ))}
          </div>
        )}
        <div className="group-chat-people" role="listbox" aria-label="People">
          {loading ? (
            <p>Searching...</p>
          ) : people.length ? (
            people.map((person) => (
              <button
                key={person.id}
                type="button"
                role="option"
                aria-selected={selected.some((item) => item.id === person.id)}
                onClick={() => togglePerson(person)}
              >
                <img src={person.avatar || '/assets/images/student.png'} alt="" />
                <span>
                  <strong>{person.name}</strong>
                  <small>{person.email}</small>
                </span>
                <span className="group-chat-choice" aria-hidden="true">
                  {selected.some((item) => item.id === person.id) ? '✓' : '+'}
                </span>
              </button>
            ))
          ) : (
            <p>No eligible people found.</p>
          )}
        </div>
        {error && (
          <p className="group-chat-dialog-error" role="alert">
            {error}
          </p>
        )}
        <footer>
          <button type="button" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" disabled={busy || !selected.length || (creating && !name.trim())}>
            {busy ? 'Saving...' : creating ? 'Create group' : 'Add member'}
          </button>
        </footer>
      </form>
    </div>,
    document.body,
  )
}
