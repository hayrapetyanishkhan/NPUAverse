import { useEffect, useState } from 'react'
import { CODE_LIFETIME_SECONDS } from './validation.js'

const secondsUntil = (date, now) =>
  date ? Math.max(0, Math.ceil((new Date(date).getTime() - now) / 1000)) : 0

const formatCountdown = (seconds) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

export function CodeVerificationActions({ expiresAt, resendAvailableAt, busy, onResend }) {
  const [now, setNow] = useState(0)

  useEffect(() => {
    const firstTick = window.setTimeout(() => setNow(Date.now()), 0)
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => {
      window.clearTimeout(firstTick)
      window.clearInterval(timer)
    }
  }, [expiresAt, resendAvailableAt])

  const expirySeconds = now ? secondsUntil(expiresAt, now) : CODE_LIFETIME_SECONDS
  const resendSeconds = now ? secondsUntil(resendAvailableAt, now) : 60

  return (
    <div className="code-verification-actions">
      {expirySeconds > 0 ? (
        <p className="code-expiry" role="timer" aria-live="off">
          Code expires in {formatCountdown(expirySeconds)}
        </p>
      ) : (
        <p className="code-expiry expired" role="status">
          Code expired. Request a new code.
        </p>
      )}
      <button type="submit" className="signin-button" disabled={busy || expirySeconds === 0}>
        Verify Code
      </button>
      <button
        type="button"
        className="resend-code-button"
        onClick={onResend}
        disabled={busy || resendSeconds > 0}
      >
        {resendSeconds > 0 ? `Resend code in ${formatCountdown(resendSeconds)}` : 'Resend code'}
      </button>
    </div>
  )
}

const AUTH_FOOTER_LINKS = ['FAQ', 'Privacy Policy', 'Terms of Service', 'About', 'Contact']

export function AuthFooter() {
  return (
    <footer className="auth-footer">
      <nav className="auth-footer-links" aria-label="Information">
        {AUTH_FOOTER_LINKS.map((label) => (
          <a key={label} href="#" title="Coming soon" onClick={(event) => event.preventDefault()}>
            {label}
          </a>
        ))}
      </nav>
    </footer>
  )
}

const PasswordIconVisible = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
    <path
      d="M10 3C5 3 1.73 7.11 1 10C1.73 12.89 5 17 10 17C15 17 18.27 12.89 19 10C18.27 7.11 15 3 10 3ZM10 15C7.24 15 5 12.76 5 10C5 7.24 7.24 5 10 5C12.76 5 15 7.24 15 10C15 12.76 12.76 15 10 15ZM10 7C8.34 7 7 8.34 7 10C7 11.66 8.34 13 10 13C11.66 13 13 11.66 13 10C13 8.34 11.66 7 10 7Z"
      fill="#666"
    />
  </svg>
)

const PasswordIconHidden = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
    <path
      d="M10 3C5 3 1.73 7.11 1 10C1.73 12.89 5 17 10 17C15 17 18.27 12.89 19 10C18.27 7.11 15 3 10 3ZM10 15C7.24 15 5 12.76 5 10C5 7.24 7.24 5 10 5C12.76 5 15 7.24 15 10C15 12.76 12.76 15 10 15ZM10 7C8.34 7 7 8.34 7 10C7 11.66 8.34 13 10 13C11.66 13 13 11.66 13 10C13 8.34 11.66 7 10 7Z"
      fill="#666"
    />
    <line x1="2" y1="2" x2="18" y2="18" stroke="#666" strokeWidth="2" />
  </svg>
)

export const PasswordInput = ({
  value,
  onChange,
  onBlur,
  error,
  placeholder,
  show,
  onToggle,
  id,
  required = true,
  hint,
}) => {
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ')

  return (
    <div className="input-group">
      <div className="input-wrapper">
        <input
          type={show ? 'text' : 'password'}
          id={id}
          placeholder={placeholder}
          value={value || ''}
          onChange={onChange}
          onBlur={onBlur}
          className={`input-field ${error ? 'error' : ''}`}
          required={required}
          aria-invalid={!!error}
          aria-describedby={describedBy || undefined}
        />
        <button
          type="button"
          className="password-toggle"
          onClick={onToggle}
          aria-label={show ? 'Hide password' : 'Show password'}
          aria-pressed={show}
        >
          {show ? <PasswordIconVisible /> : <PasswordIconHidden />}
        </button>
      </div>
      {hint && (
        <span id={`${id}-hint`} className="password-hint">
          {hint}
        </span>
      )}
      {error && (
        <span id={`${id}-error`} className="error-message" role="alert">
          {error}
        </span>
      )}
    </div>
  )
}
