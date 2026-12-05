import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { FeedbackContext } from './feedback-context.js'

import './FeedbackProvider.css'

export function FeedbackProvider({ children }) {
  const [toast, setToast] = useState(null)
  const [dialog, setDialog] = useState(null)
  const resolver = useRef(null)
  const cancelButton = useRef(null)

  const notify = useCallback((message, tone = 'info') => {
    setToast({ message: String(message), tone, id: Date.now() })
  }, [])

  const askConfirm = useCallback(
    (message, options = {}) =>
      new Promise((resolve) => {
        resolver.current?.(false)
        resolver.current = resolve
        setDialog({ message: String(message), label: options.label || 'Confirm' })
      }),
    [],
  )

  const closeDialog = useCallback((confirmed) => {
    const resolve = resolver.current
    resolver.current = null
    setDialog(null)
    resolve?.(confirmed)
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 5000)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    if (!dialog) return
    const previousFocus = document.activeElement
    cancelButton.current?.focus()
    const onKeyDown = (event) => {
      if (event.key === 'Escape') closeDialog(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      previousFocus?.focus()
    }
  }, [dialog, closeDialog])

  return (
    <FeedbackContext.Provider value={{ notify, askConfirm }}>
      {children}
      {createPortal(
        <>
          {toast && (
            <div className={`app-toast app-toast-${toast.tone}`} role="status">
              <span>{toast.message}</span>
              <button type="button" aria-label="Dismiss message" onClick={() => setToast(null)}>
                ×
              </button>
            </div>
          )}
          {dialog && (
            <div className="app-confirm-overlay" onMouseDown={() => closeDialog(false)}>
              <div
                className="app-confirm-dialog"
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="app-confirm-title"
                aria-describedby="app-confirm-message"
                onMouseDown={(event) => event.stopPropagation()}
              >
                <h2 id="app-confirm-title">Confirm action</h2>
                <p id="app-confirm-message">{dialog.message}</p>
                <div className="app-confirm-actions">
                  <button type="button" ref={cancelButton} onClick={() => closeDialog(false)}>
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="app-confirm-primary"
                    onClick={() => closeDialog(true)}
                  >
                    {dialog.label}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>,
        document.body,
      )}
    </FeedbackContext.Provider>
  )
}
