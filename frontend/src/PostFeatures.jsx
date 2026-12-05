import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import './PostFeatures.css'

const newQuestion = () => ({
  key: crypto.randomUUID(),
  prompt: '',
  isMultiple: false,
  options: [newOption(), newOption()],
})
const newOption = () => ({ key: crypto.randomUUID(), label: '', isCorrect: false })
const MAX_FILES = 8
const MAX_FILE_SIZE = 25 * 1024 * 1024
const MEDIA_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'video/mp4',
  'video/webm',
  'video/ogg',
  'video/quicktime',
])

async function postJson(path, body) {
  const response = await fetch(path, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Something went wrong.')
  return data
}

const fileToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`))
    reader.readAsDataURL(file)
  })

export function PostComposer({
  initialType,
  onClose,
  onPublished,
  isLecturer,
  profilePhoto,
  accountName,
}) {
  const [type, setType] = useState(initialType)
  const [text, setText] = useState('')
  const [media, setMedia] = useState([])
  const [questions, setQuestions] = useState([newQuestion()])
  const [groups, setGroups] = useState([])
  const [selectedGroups, setSelectedGroups] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [mentionQuery, setMentionQuery] = useState(null)
  const [mentionRange, setMentionRange] = useState(null)
  const [mentionResults, setMentionResults] = useState([])
  const mediaRef = useRef(media)
  const fileInputRef = useRef(null)
  const textareaRef = useRef(null)
  mediaRef.current = media

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape' && !busy && mentionQuery === null) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, mentionQuery, onClose])

  useEffect(() => {
    if (!mentionQuery || mentionQuery.length < 2) return

    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      fetch(`/api/posts/mentions?q=${encodeURIComponent(mentionQuery)}`, {
        credentials: 'same-origin',
        signal: controller.signal,
      })
        .then((response) => response.json())
        .then((data) => setMentionResults(data.people || []))
        .catch((cause) => {
          if (cause.name !== 'AbortError') setMentionResults([])
        })
    }, 200)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [mentionQuery])

  function updateMention(textValue, cursor) {
    const prefix = textValue.slice(0, cursor)
    const match = /(?:^|\s)@([a-zA-Z0-9._%+-]*)$/.exec(prefix)
    setMentionQuery(match ? match[1] : null)
    setMentionRange(match ? { start: cursor - match[1].length - 1, end: cursor } : null)
    if (!match) setMentionResults([])
  }

  function selectMention(person) {
    if (!mentionRange) return

    const insertion = `@${person.email} `
    const nextText = text.slice(0, mentionRange.start) + insertion + text.slice(mentionRange.end)
    const nextCursor = mentionRange.start + insertion.length
    setText(nextText)
    setMentionQuery(null)
    setMentionResults([])
    window.requestAnimationFrame(() => {
      textareaRef.current?.focus()
      textareaRef.current?.setSelectionRange(nextCursor, nextCursor)
    })
  }

  useEffect(() => {
    if (type !== 'announcement' || !isLecturer) return
    let active = true
    fetch('/api/academic-groups', { credentials: 'same-origin' })
      .then(async (response) => {
        const data = await response.json()
        if (!response.ok) throw new Error(data.error)
        return data
      })
      .then((data) => {
        if (active) setGroups(data.groups)
      })
      .catch((cause) => {
        if (active) setError(cause.message || 'Could not load your groups.')
      })
    return () => {
      active = false
    }
  }, [type, isLecturer])

  useEffect(() => () => mediaRef.current.forEach((item) => URL.revokeObjectURL(item.preview)), [])

  function addMedia(event) {
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    if (media.length + files.length > MAX_FILES)
      return setError(`You can attach up to ${MAX_FILES} files.`)
    if (files.some((file) => file.size > MAX_FILE_SIZE || !MEDIA_TYPES.has(file.type)))
      return setError('Use JPG, PNG, GIF, WebP, MP4, WebM, Ogg, or MOV files under 25 MB each.')
    if (
      [...media.map((item) => item.file), ...files].reduce((total, file) => total + file.size, 0) >
      70 * 1024 * 1024
    )
      return setError('The total attachment size must be under 70 MB.')
    setMedia((current) => [
      ...current,
      ...files.map((file) => ({
        key: crypto.randomUUID(),
        file,
        preview: URL.createObjectURL(file),
      })),
    ])
    setError('')
  }

  function updateQuestion(key, changes) {
    setQuestions((current) =>
      current.map((question) => (question.key === key ? { ...question, ...changes } : question)),
    )
  }

  function updateOption(question, key, changes) {
    const options = question.options.map((option) =>
      option.key === key
        ? { ...option, ...changes }
        : !question.isMultiple && changes.isCorrect
          ? { ...option, isCorrect: false }
          : option,
    )
    updateQuestion(question.key, { options })
  }

  async function publish() {
    setError('')
    if (type === 'quiz') {
      if (
        !questions.length ||
        questions.some(
          (question) =>
            !question.prompt.trim() ||
            question.options.length < 2 ||
            question.options.some((option) => !option.label.trim()) ||
            !question.options.some((option) => option.isCorrect) ||
            (!question.isMultiple &&
              question.options.filter((option) => option.isCorrect).length !== 1),
        )
      ) {
        return setError('Complete every question, add two options, and mark the correct answer.')
      }
    } else if (!text.trim() && !media.length)
      return setError('Write something or add media before publishing.')
    if (type === 'media' && !media.length) return setError('Add at least one image or video.')
    setBusy(true)
    try {
      const files =
        type === 'quiz'
          ? []
          : await Promise.all(
              media.map(async (item) => ({ dataUrl: await fileToDataUrl(item.file) })),
            )
      const data = await postJson('/api/posts', {
        type: type === 'post' ? (files.length ? 'media' : 'text') : type,
        text,
        media: files,
        groupIds: type === 'announcement' && isLecturer ? selectedGroups : [],
        questions:
          type === 'quiz'
            ? questions.map((question) => ({
                prompt: question.prompt,
                isMultiple: question.isMultiple,
                options: question.options.map((option) => ({
                  label: option.label,
                  isCorrect: option.isCorrect,
                })),
              }))
            : undefined,
      })
      onPublished(data.post)
      onClose()
    } catch (cause) {
      setError(cause.message)
    } finally {
      setBusy(false)
    }
  }

  return createPortal(
    <div
      className="post-feature-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose()
      }}
    >
      <section
        className={`post-feature-modal ${type === 'quiz' ? 'quiz-modal' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="post-feature-title"
      >
        <header className="post-feature-header">
          <h2 id="post-feature-title">
            {type === 'quiz'
              ? 'Create a quiz'
              : type === 'announcement'
                ? 'Create an announcement'
                : 'Create a post'}
          </h2>
          <button
            type="button"
            className="post-feature-close"
            aria-label="Cancel and close"
            onClick={onClose}
            disabled={busy}
          >
            ×
          </button>
        </header>
        <div className="post-feature-body">
          <div className="post-feature-author">
            <img src={profilePhoto} alt="" />
            <strong>{accountName}</strong>
          </div>
          <div className="post-mention-editor">
            <textarea
              ref={textareaRef}
              className="post-modal-textarea"
              autoFocus
              value={text}
              onChange={(event) => {
                setText(event.target.value)
                updateMention(event.target.value, event.target.selectionStart)
              }}
              onSelect={(event) => updateMention(event.target.value, event.target.selectionStart)}
              onKeyDown={(event) => {
                if (event.key === 'Escape' && mentionQuery !== null) {
                  event.stopPropagation()
                  setMentionQuery(null)
                  setMentionResults([])
                }
                if (event.key === 'Enter' && mentionResults.length) {
                  event.preventDefault()
                  selectMention(mentionResults[0])
                }
              }}
              placeholder={
                type === 'quiz'
                  ? 'Add a note about your quiz (optional)'
                  : type === 'announcement'
                    ? 'Share your announcement...'
                    : 'What do you want to talk about?'
              }
              rows={3}
              maxLength={10000}
            />
            {mentionQuery !== null && mentionResults.length > 0 && (
              <div className="post-mention-results" role="listbox" aria-label="Mention a person">
                {mentionResults.map((person) => (
                  <button
                    key={person.id}
                    type="button"
                    role="option"
                    aria-selected="false"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => selectMention(person)}
                  >
                    <img src={person.avatar || '/assets/images/student.png'} alt="" />
                    <span>
                      <strong>{person.name}</strong>
                      <small>{person.email}</small>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
          {type === 'quiz' ? (
            <div className="quiz-editor">
              {questions.map((question, index) => (
                <fieldset key={question.key} className="quiz-editor-question">
                  <legend>Question {index + 1}</legend>
                  <div className="quiz-editor-row">
                    <input
                      aria-label={`Question ${index + 1}`}
                      placeholder="Write a question"
                      value={question.prompt}
                      onChange={(event) =>
                        updateQuestion(question.key, { prompt: event.target.value })
                      }
                    />
                    <button
                      type="button"
                      aria-label={`Remove question ${index + 1}`}
                      disabled={questions.length === 1}
                      onClick={() =>
                        setQuestions((current) =>
                          current.filter((item) => item.key !== question.key),
                        )
                      }
                    >
                      ×
                    </button>
                  </div>
                  <label className="quiz-multiple-toggle">
                    <input
                      type="checkbox"
                      checked={question.isMultiple}
                      onChange={(event) =>
                        updateQuestion(question.key, {
                          isMultiple: event.target.checked,
                          options: event.target.checked
                            ? question.options
                            : question.options.map((option, optionIndex) => ({
                                ...option,
                                isCorrect:
                                  optionIndex ===
                                  question.options.findIndex((item) => item.isCorrect),
                              })),
                        })
                      }
                    />{' '}
                    Multiple correct answers
                  </label>
                  <div className="quiz-editor-options">
                    {question.options.map((option, optionIndex) => (
                      <div className="quiz-editor-row" key={option.key}>
                        <input
                          type={question.isMultiple ? 'checkbox' : 'radio'}
                          name={`correct-${question.key}`}
                          checked={option.isCorrect}
                          aria-label={`Mark option ${optionIndex + 1} correct`}
                          onChange={() =>
                            updateOption(question, option.key, {
                              isCorrect: question.isMultiple ? !option.isCorrect : true,
                            })
                          }
                        />
                        <input
                          aria-label={`Answer option ${optionIndex + 1}`}
                          placeholder={`Option ${optionIndex + 1}`}
                          value={option.label}
                          onChange={(event) =>
                            updateOption(question, option.key, { label: event.target.value })
                          }
                        />
                        <button
                          type="button"
                          aria-label={`Remove option ${optionIndex + 1}`}
                          disabled={question.options.length <= 2}
                          onClick={() =>
                            updateQuestion(question.key, {
                              options: question.options.filter((item) => item.key !== option.key),
                            })
                          }
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="post-feature-secondary"
                    disabled={question.options.length >= 10}
                    onClick={() =>
                      updateQuestion(question.key, { options: [...question.options, newOption()] })
                    }
                  >
                    + Add option
                  </button>
                </fieldset>
              ))}
              <button
                type="button"
                className="post-feature-secondary"
                disabled={questions.length >= 30}
                onClick={() => setQuestions((current) => [...current, newQuestion()])}
              >
                + Add question
              </button>
            </div>
          ) : (
            <>
              {type === 'announcement' && isLecturer && (
                <div className="post-feature-groups">
                  <strong>Target academic groups</strong>
                  <p>Select groups, or leave empty for everyone.</p>
                  <div className="post-feature-group-list">
                    {groups.map((group) => (
                      <label key={group.id}>
                        <input
                          type="checkbox"
                          checked={selectedGroups.includes(group.id)}
                          onChange={() =>
                            setSelectedGroups((current) =>
                              current.includes(group.id)
                                ? current.filter((id) => id !== group.id)
                                : [...current, group.id],
                            )
                          }
                        />{' '}
                        {group.name}
                      </label>
                    ))}
                  </div>
                  {!groups.length && <p>No academic groups have been created yet.</p>}
                </div>
              )}
              <div className="post-feature-previews">
                {media.map((item) => (
                  <div className="post-feature-preview" key={item.key}>
                    {item.file.type.startsWith('video/') ? (
                      <video src={item.preview} controls aria-label={item.file.name} />
                    ) : (
                      <img src={item.preview} alt={item.file.name} />
                    )}
                    <div>
                      <span>{item.file.name}</span>
                      <button
                        type="button"
                        aria-label={`Remove ${item.file.name}`}
                        onClick={() => {
                          URL.revokeObjectURL(item.preview)
                          setMedia((current) => current.filter((file) => file.key !== item.key))
                        }}
                      >
                        ×
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {(type === 'media' || type === 'announcement') && (
                <>
                  <button
                    className="post-feature-upload"
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    + Add images or videos
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/gif,image/webp,video/mp4,video/webm,video/ogg,video/quicktime"
                    multiple
                    hidden
                    onChange={addMedia}
                  />
                </>
              )}
            </>
          )}
          {error && (
            <p className="post-feature-error" role="alert">
              {error}
            </p>
          )}
        </div>
        <footer className="post-feature-footer">
          <div className="post-feature-types" aria-label="Post type">
            {['media', 'quiz', 'announcement'].map((choice) => (
              <button
                type="button"
                key={choice}
                className={type === choice ? 'active' : ''}
                onClick={() => {
                  setType(choice)
                  setError('')
                }}
                disabled={busy}
              >
                <img
                  src={`/assets/icons/${
                    choice === 'media' ? 'picture' : choice === 'quiz' ? 'list-check' : 'bell'
                  }.svg`}
                  alt=""
                />
                {choice === 'media' ? 'Media' : choice === 'quiz' ? 'Quiz' : 'Announcement'}
              </button>
            ))}
          </div>
          <button type="button" className="post-modal-submit-btn" onClick={publish} disabled={busy}>
            {busy ? 'Publishing...' : type === 'quiz' ? 'Publish Quiz' : 'Publish'}
          </button>
        </footer>
      </section>
    </div>,
    document.body,
  )
}

export function QuizCard({ post, currentUserId, onSubmitted }) {
  const [answers, setAnswers] = useState({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const isAuthor = post.authorId === currentUserId
  const isReview = isAuthor || Boolean(post.myAttempt)
  const selectedAnswers = post.myAttempt?.answers || answers
  async function submit(event) {
    event.preventDefault()
    if (post.questions.some((question) => !answers[question.id]?.length))
      return setError('Answer every question before submitting.')
    setBusy(true)
    setError('')
    try {
      const data = await postJson(`/api/posts/${post.id}/attempts`, { answers })
      onSubmitted(data.post)
    } catch (cause) {
      setError(cause.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="quiz-card">
      <strong className="quiz-card-title">
        Quiz · {post.questions.length} {post.questions.length === 1 ? 'question' : 'questions'}
      </strong>
      {isAuthor && (
        <p className="quiz-participant-count">
          {post.participantCount} {post.participantCount === 1 ? 'person has' : 'people have'} taken
          this quiz
        </p>
      )}
      {post.myAttempt && (
        <p className="quiz-result" role="status">
          Your result: {post.myAttempt.score}/{post.myAttempt.totalQuestions} correct answers
        </p>
      )}
      <form onSubmit={submit}>
        {post.questions.map((question, index) => (
          <fieldset key={question.id} className="quiz-card-question">
            <legend>
              {index + 1}. {question.prompt}
            </legend>
            <small>
              {isReview
                ? question.isMultiple
                  ? 'Multiple answers'
                  : 'Single answer'
                : question.isMultiple
                  ? 'Select all correct answers'
                  : 'Select one answer'}
            </small>
            {question.options.map((option) => {
              const selected = (selectedAnswers[question.id] || []).includes(option.id)
              const showCorrect = isReview && option.isCorrect
              const showWrong = isReview && selected && !option.isCorrect

              return (
                <label
                  key={option.id}
                  className={`quiz-answer ${showCorrect ? 'quiz-answer-correct' : ''} ${
                    showWrong ? 'quiz-answer-wrong' : ''
                  } ${isReview ? 'quiz-answer-review' : ''}`}
                >
                  <input
                    type={question.isMultiple ? 'checkbox' : 'radio'}
                    name={`quiz-${post.id}-${question.id}`}
                    checked={selected}
                    disabled={isReview}
                    onChange={() =>
                      setAnswers((current) => ({
                        ...current,
                        [question.id]: question.isMultiple
                          ? (current[question.id] || []).includes(option.id)
                            ? current[question.id].filter((id) => id !== option.id)
                            : [...(current[question.id] || []), option.id]
                          : [option.id],
                      }))
                    }
                  />
                  {option.label}
                  {showCorrect && (
                    <span className="quiz-answer-mark" aria-label="Correct answer">
                      ✓
                    </span>
                  )}
                  {showWrong && (
                    <span className="quiz-answer-mark" aria-label="Incorrect answer">
                      ✕
                    </span>
                  )}
                </label>
              )
            })}
          </fieldset>
        ))}
        {error && (
          <p role="alert" className="post-feature-error">
            {error}
          </p>
        )}
        {!isReview && (
          <button className="post-modal-submit-btn" type="submit" disabled={busy}>
            {busy ? 'Submitting...' : 'Submit quiz'}
          </button>
        )}
      </form>
    </div>
  )
}

export function PostAttachments({ attachments }) {
  if (!attachments?.length) return null
  return (
    <div className="post-attachment-grid">
      {attachments.map((file) =>
        file.type.startsWith('video/') ? (
          <video key={file.url} src={file.url} controls preload="metadata" />
        ) : (
          <img key={file.url} src={file.url} alt="Post attachment" />
        ),
      )}
    </div>
  )
}
