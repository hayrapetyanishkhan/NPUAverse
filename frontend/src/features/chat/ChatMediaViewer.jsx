import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

export function ChatMediaViewer({ media, onClose }) {
  const closeRef = useRef(null)

  useEffect(() => {
    const previousFocus = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      previousFocus?.focus?.()
    }
  }, [onClose])

  return createPortal(
    <div
      className="chat-media-viewer-overlay"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="chat-media-viewer" role="dialog" aria-modal="true" aria-label={media.name}>
        <div className="chat-media-viewer-header">
          <span title={media.name}>{media.name}</span>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close media">
            ×
          </button>
        </div>
        <div className="chat-media-viewer-content">
          {media.kind === 'image' && <img src={media.url} alt={media.name} />}
          {media.kind === 'video' && <video src={media.url} controls autoPlay />}
          {media.kind === 'audio' && <audio src={media.url} controls autoPlay />}
        </div>
      </div>
    </div>,
    document.body,
  )
}
