import { useEffect, useRef, useState } from 'react'

function ResourcePickerSymbol({ kind, small = false }) {
  return (
    <span className={`library-picker-symbol ${small ? 'small' : ''}`} aria-hidden="true">
      {kind === 'group' ? (
        <svg viewBox="0 0 24 24" fill="none">
          <circle cx="9" cy="8" r="3" />
          <path d="M3.5 19v-2a5.5 5.5 0 0 1 11 0v2M17 5.5a3 3 0 0 1 0 5.5M17 13a5 5 0 0 1 3.5 4.8V19" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" fill="none">
          <path d="M12 5.5c-2.3-1.3-5-1.5-8-1v14c3-.5 5.7-.3 8 1 2.3-1.3 5-1.5 8-1v-14c-3-.5-5.7-.3-8 1ZM12 5.5v14" />
        </svg>
      )}
    </span>
  )
}

export function ResourcePicker({
  id,
  label,
  labelClassName,
  className,
  kind,
  value,
  options,
  emptyLabel,
  onChange,
}) {
  const [open, setOpen] = useState(false)
  const wrapperRef = useRef(null)
  const triggerRef = useRef(null)
  const menuRef = useRef(null)
  const choices = [
    { value: '', label: emptyLabel },
    ...options.map((option) => ({ value: option, label: option })),
  ]

  useEffect(() => {
    if (!open) return
    menuRef.current?.querySelector('[aria-selected="true"]')?.focus()
    const closeOnOutsideClick = (event) => {
      if (!wrapperRef.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick)
  }, [open])

  const handleMenuKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      setOpen(false)
      triggerRef.current?.focus()
      return
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const items = Array.from(menuRef.current?.querySelectorAll('[role="option"]') || [])
    const current = items.indexOf(document.activeElement)
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? items.length - 1
          : event.key === 'ArrowDown'
            ? Math.min(current + 1, items.length - 1)
            : Math.max(current - 1, 0)
    items[next]?.focus()
  }

  return (
    <div
      className={`library-picker ${className} ${open ? 'open' : ''}`}
      ref={wrapperRef}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget))
          setOpen(false)
      }}
    >
      <label id={`${id}-label`} htmlFor={id} className={labelClassName}>
        {label}
      </label>
      <button
        id={id}
        ref={triggerRef}
        type="button"
        className={`library-picker-trigger ${open ? 'open' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-options`}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            setOpen(true)
          }
        }}
      >
        <ResourcePickerSymbol kind={kind} />
        <span className="library-picker-value">{value || emptyLabel}</span>
        <svg className="library-picker-chevron" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="m5 7.5 5 5 5-5" />
        </svg>
      </button>
      {open && (
        <div
          id={`${id}-options`}
          ref={menuRef}
          className="library-picker-options"
          role="listbox"
          aria-labelledby={`${id}-label`}
          onKeyDown={handleMenuKeyDown}
        >
          {choices.map((choice) => (
            <button
              key={choice.value || 'all'}
              type="button"
              role="option"
              aria-selected={value === choice.value}
              className={`library-picker-option ${value === choice.value ? 'selected' : ''}`}
              onClick={() => {
                onChange(choice.value)
                setOpen(false)
                triggerRef.current?.focus()
              }}
            >
              <span className="library-picker-option-content">
                <ResourcePickerSymbol kind={kind} small />
                <span>{choice.label}</span>
              </span>
              {value === choice.value && (
                <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path d="m4 10 4 4 8-8" />
                </svg>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
