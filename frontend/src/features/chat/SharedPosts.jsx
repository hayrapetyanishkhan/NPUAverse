import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

export function ShareToChatDialog({ post, author, onClose, onSend }) {
  const [query, setQuery] = useState('')
  const [recipientId, setRecipientId] = useState(null)
  const [contacts, setContacts] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const searchRef = useRef(null)
  const recipients = contacts
  const matchingChats = recipients.filter((chat) =>
    chat.name.toLowerCase().includes(query.trim().toLowerCase()),
  )
  const previewText =
    post.text ||
    (post.content && !['text', 'image', 'announcement'].includes(post.content)
      ? post.content
      : 'Media post')

  useEffect(() => {
    searchRef.current?.focus()
    const handleEscape = (event) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [onClose])

  useEffect(() => {
    let active = true
    fetch('/api/share/contacts', { credentials: 'same-origin' })
      .then(async (response) => {
        const data = await response.json()
        if (!response.ok) throw new Error(data.error)
        return data
      })
      .then((data) => {
        if (active)
          setContacts(
            data.contacts.map((contact) => ({
              ...contact,
              avatar: contact.avatar || '/assets/images/student.png',
            })),
          )
      })
      .catch((cause) => {
        if (active) setError(cause.message || 'Could not load contacts.')
      })
    return () => {
      active = false
    }
  }, [post.authorId])

  async function send() {
    if (recipientId === null || busy) return
    setBusy(true)
    setError('')
    try {
      await onSend(post, recipientId, author)
    } catch (cause) {
      setError(cause.message)
    } finally {
      setBusy(false)
    }
  }

  return createPortal(
    <>
      <div className="share-dialog-overlay" onClick={onClose} />
      <div
        className="share-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-dialog-title"
      >
        <div className="share-dialog-header">
          <h3 id="share-dialog-title">Send in a chat</h3>
          <button type="button" onClick={onClose} aria-label="Close share dialog">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M6 6l12 12M18 6 6 18"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
        <div className="share-dialog-body">
          <div className="share-post-preview">
            <span>
              {post.content === 'announcement' ? 'Announcement' : 'Post'} by {author}
            </span>
            <p>{previewText}</p>
          </div>
          <label className="share-search-label" htmlFor="share-chat-search">
            Choose a chat
          </label>
          <input
            id="share-chat-search"
            ref={searchRef}
            className="share-chat-search"
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setRecipientId(null)
            }}
            placeholder="Search chats"
          />
          <div className="share-recipient-list">
            {matchingChats.length ? (
              matchingChats.map((chat) => (
                <button
                  key={chat.id}
                  type="button"
                  className={`share-recipient ${recipientId === chat.id ? 'selected' : ''}`}
                  aria-pressed={recipientId === chat.id}
                  onClick={() => setRecipientId(chat.id)}
                >
                  <span
                    className="share-recipient-avatar"
                    style={{
                      backgroundColor: chat.avatar?.startsWith('#') ? chat.avatar : '#e8f2ff',
                    }}
                    aria-hidden="true"
                  >
                    {chat.avatar?.startsWith('/') || chat.avatar?.startsWith('http') ? (
                      <img src={chat.avatar} alt="" />
                    ) : (
                      chat.name.slice(0, 1)
                    )}
                  </span>
                  <span className="share-recipient-name">{chat.name}</span>
                  {recipientId === chat.id && (
                    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                      <path
                        d="m4 10 4 4 8-8"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                </button>
              ))
            ) : (
              <p className="share-empty">
                {recipients.length
                  ? 'No matching contacts.'
                  : 'No connections or chat contacts yet.'}
              </p>
            )}
          </div>
          {error && (
            <p className="social-error" role="alert">
              {error}
            </p>
          )}
        </div>
        <div className="share-dialog-footer">
          <button
            type="button"
            className="signin-button"
            disabled={recipientId === null || busy}
            onClick={send}
          >
            {busy ? 'Sending...' : 'Send to chat'}
          </button>
        </div>
      </div>
    </>,
    document.body,
  )
}

export function SharedPostCard({ post }) {
  const [imageFailed, setImageFailed] = useState(false)

  return (
    <div className="chat-shared-post">
      <span className="chat-shared-post-type">
        {post.isAnnouncement ? 'Announcement' : 'Post'}
        {post.audience !== 'Anyone' ? ` · ${post.audience}` : ''}
      </span>
      <strong>{post.author}</strong>
      <p>{post.text}</p>
      {post.image && !imageFailed && (
        <img src={post.image} alt="Shared post attachment" onError={() => setImageFailed(true)} />
      )}
    </div>
  )
}
