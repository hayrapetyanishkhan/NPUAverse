import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useFeedback } from './feedback-context.js'
import './SocialFeatures.css'

async function requestJson(path, method = 'GET', body) {
  const response = await fetch(path, {
    method,
    credentials: 'same-origin',
    ...(body
      ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : {}),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Something went wrong.')
  return data
}

function mergeComments(current, incoming) {
  return [
    ...new Map([...current, ...incoming].map((comment) => [comment.id, comment])).values(),
  ].sort((first, second) => first.id - second.id)
}

function CommentMenu({ canDelete, canReport, onDelete, onReport, label }) {
  const [open, setOpen] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const closeOutside = (event) => {
      if (!menuRef.current?.contains(event.target)) setOpen(false)
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  if (!canDelete && !canReport) return null
  return (
    <div className="social-comment-menu" ref={menuRef}>
      <button
        type="button"
        className="social-comment-menu-toggle"
        aria-label={`More options for ${label}`}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <img src="/assets/icons/menu-dots.svg" alt="" width="18" height="18" />
      </button>
      {open && (
        <div className="social-comment-menu-dropdown">
          {canReport && (
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                onReport()
              }}
            >
              Report {label}
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                onDelete()
              }}
            >
              Delete {label}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function CommentThread({
  comment,
  postId,
  postAuthorId,
  onAdded,
  onDelete,
  onDeleted,
  onReport,
  currentUserId,
  currentUserAvatar,
}) {
  const [item, setItem] = useState(comment)
  const [replies, setReplies] = useState([])
  const [loadedReplyCount, setLoadedReplyCount] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [showReply, setShowReply] = useState(false)
  const [replyText, setReplyText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    if (!comment.replyCount) return
    requestJson(`/api/comments/${comment.id}/replies?offset=0`)
      .then((data) => {
        if (active) {
          setReplies(data.comments)
          setLoadedReplyCount(data.comments.length)
          setHasMore(data.hasMore)
        }
      })
      .catch((cause) => {
        if (active) setError(cause.message)
      })
    return () => {
      active = false
    }
  }, [comment.id, comment.replyCount])

  async function toggleLike(target, update) {
    try {
      const data = await requestJson(
        `/api/comments/${target.id}/like`,
        target.likedByMe ? 'DELETE' : 'POST',
      )
      update((current) => ({ ...current, likedByMe: data.liked, likes: data.likes }))
    } catch (cause) {
      setError(cause.message)
    }
  }

  async function submitReply(event) {
    event.preventDefault()
    if (!replyText.trim() || busy) return
    setBusy(true)
    try {
      const data = await requestJson(`/api/posts/${postId}/comments`, 'POST', {
        content: replyText.trim(),
        parentCommentId: comment.id,
      })
      setReplies((current) => mergeComments(current, [data.comment]))
      setItem((current) => ({ ...current, replyCount: current.replyCount + 1 }))
      setReplyText('')
      setShowReply(false)
      onAdded()
      setError('')
    } catch (cause) {
      setError(cause.message)
    } finally {
      setBusy(false)
    }
  }

  async function loadReplies() {
    try {
      const data = await requestJson(
        `/api/comments/${comment.id}/replies?offset=${loadedReplyCount}`,
      )
      setReplies((current) => mergeComments(current, data.comments))
      setLoadedReplyCount((current) => current + data.comments.length)
      setHasMore(data.hasMore)
    } catch (cause) {
      setError(cause.message)
    }
  }

  async function deleteSelf() {
    try {
      const result = await onDelete(item.id)
      if (!result) return
      setShowReply(false)
      if (result.hasReplies) {
        setItem((current) => ({
          ...current,
          isDeleted: true,
          content: 'This comment was deleted.',
          author: 'Deleted comment',
          authorId: null,
          avatarUrl: null,
        }))
      } else {
        onDeleted(item.id)
      }
      setError('')
    } catch (cause) {
      setError(cause.message)
    }
  }

  async function deleteReply(replyId) {
    try {
      const result = await onDelete(replyId)
      if (!result) return
      setReplies((current) => current.filter((reply) => reply.id !== replyId))
      setLoadedReplyCount((current) => Math.max(0, current - 1))
      setItem((current) => ({ ...current, replyCount: Math.max(0, current.replyCount - 1) }))
      if (item.isDeleted && item.replyCount <= 1) onDeleted(item.id)
      setError('')
    } catch (cause) {
      setError(cause.message)
    }
  }

  return (
    <div className="social-thread">
      <div className="social-comment">
        <img
          className="social-comment-avatar"
          src={
            (item.isDeleted ? '/assets/images/Polytech_Logo.png' : item.avatarUrl) ||
            (item.authorId === currentUserId ? currentUserAvatar : '/assets/images/student.png')
          }
          alt=""
        />
        <div className="social-comment-main">
          <div className="social-comment-heading">
            <strong>{item.author || 'NPUAverse user'}</strong>
            {!item.isDeleted && (
              <CommentMenu
                label="comment"
                canDelete={item.authorId === currentUserId || postAuthorId === currentUserId}
                canReport={item.authorId !== currentUserId}
                onDelete={deleteSelf}
                onReport={() => onReport(item.id)}
              />
            )}
          </div>
          <p>{item.content}</p>
          {!item.isDeleted && (
            <div className="social-comment-actions">
              <button
                type="button"
                aria-pressed={item.likedByMe}
                onClick={() => toggleLike(item, setItem)}
              >
                {item.likedByMe ? 'Unlike' : 'Like'}
                {item.likes ? ` · ${item.likes}` : ''}
              </button>
              <button type="button" onClick={() => setShowReply((value) => !value)}>
                Reply
              </button>
            </div>
          )}
        </div>
      </div>
      {showReply && (
        <form className="social-reply-form" onSubmit={submitReply}>
          <input
            aria-label={`Reply to ${item.author}`}
            placeholder={`Reply to ${item.author}...`}
            value={replyText}
            onChange={(event) => setReplyText(event.target.value)}
            maxLength={2000}
            autoFocus
          />
          <button type="submit" disabled={!replyText.trim() || busy}>
            Reply
          </button>
        </form>
      )}
      {replies.length > 0 && (
        <div className="social-replies">
          {replies.map((reply) => (
            <ReplyRow
              key={reply.id}
              reply={reply}
              currentUserId={currentUserId}
              currentUserAvatar={currentUserAvatar}
              postAuthorId={postAuthorId}
              onLike={toggleLike}
              onReply={() => setShowReply(true)}
              onDelete={() => deleteReply(reply.id)}
              onReport={() => onReport(reply.id)}
            />
          ))}
        </div>
      )}
      {hasMore && (
        <button className="social-load-more social-reply-more" type="button" onClick={loadReplies}>
          View more replies
        </button>
      )}
      {error && (
        <p className="social-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

function ReplyRow({
  reply,
  onLike,
  onReply,
  onDelete,
  onReport,
  postAuthorId,
  currentUserId,
  currentUserAvatar,
}) {
  const [item, setItem] = useState(reply)
  return (
    <div className="social-comment social-reply">
      <img
        className="social-comment-avatar"
        src={
          item.avatarUrl ||
          (item.authorId === currentUserId ? currentUserAvatar : '/assets/images/student.png')
        }
        alt=""
      />
      <div className="social-comment-main">
        <div className="social-comment-heading">
          <strong>{item.author || 'NPUAverse user'}</strong>
          <CommentMenu
            label="reply"
            canDelete={item.authorId === currentUserId || postAuthorId === currentUserId}
            canReport={item.authorId !== currentUserId}
            onDelete={onDelete}
            onReport={onReport}
          />
        </div>
        <p>{item.content}</p>
        <div className="social-comment-actions">
          <button type="button" aria-pressed={item.likedByMe} onClick={() => onLike(item, setItem)}>
            {item.likedByMe ? 'Unlike' : 'Like'}
            {item.likes ? ` · ${item.likes}` : ''}
          </button>
          <button type="button" onClick={onReply}>
            Reply
          </button>
        </div>
      </div>
    </div>
  )
}

export function PostComments({
  postId,
  postAuthorId,
  onCountChange,
  currentUserId,
  currentUserAvatar,
}) {
  const { askConfirm } = useFeedback()
  const [comments, setComments] = useState([])
  const [loadedCommentCount, setLoadedCommentCount] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [reportCommentId, setReportCommentId] = useState(null)

  useEffect(() => {
    let active = true
    requestJson(`/api/posts/${postId}/comments?offset=0`)
      .then((data) => {
        if (active) {
          setComments(data.comments)
          setLoadedCommentCount(data.comments.length)
          setHasMore(data.hasMore)
        }
      })
      .catch((cause) => {
        if (active) setError(cause.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [postId])

  async function loadMore() {
    try {
      const data = await requestJson(`/api/posts/${postId}/comments?offset=${loadedCommentCount}`)
      setComments((current) => mergeComments(current, data.comments))
      setLoadedCommentCount((current) => current + data.comments.length)
      setHasMore(data.hasMore)
    } catch (cause) {
      setError(cause.message)
    }
  }

  async function submit(event) {
    event.preventDefault()
    if (!text.trim() || busy) return
    setBusy(true)
    try {
      const data = await requestJson(`/api/posts/${postId}/comments`, 'POST', {
        content: text.trim(),
      })
      setComments((current) => mergeComments(current, [data.comment]))
      setText('')
      onCountChange(1)
      setError('')
    } catch (cause) {
      setError(cause.message)
    } finally {
      setBusy(false)
    }
  }

  async function deleteComment(commentId) {
    if (!(await askConfirm('Delete this comment?', { label: 'Delete' }))) return null
    const data = await requestJson(`/api/comments/${commentId}`, 'DELETE')
    onCountChange(-1)
    return data
  }

  return (
    <section className="post-comments-section" aria-label="Comments">
      <div className="social-comments-list">
        {comments.map((comment) => (
          <CommentThread
            key={comment.id}
            comment={comment}
            postId={postId}
            postAuthorId={postAuthorId}
            onAdded={() => onCountChange(1)}
            onDelete={deleteComment}
            onDeleted={(id) => {
              setComments((current) => current.filter((item) => item.id !== id))
              setLoadedCommentCount((current) => Math.max(0, current - 1))
            }}
            onReport={setReportCommentId}
            currentUserId={currentUserId}
            currentUserAvatar={currentUserAvatar}
          />
        ))}
      </div>
      {loading && <p className="social-helper">Loading comments...</p>}
      {!loading && !comments.length && (
        <p className="social-helper">No comments yet. Be the first to comment.</p>
      )}
      {hasMore && (
        <button type="button" className="social-load-more" onClick={loadMore}>
          Load more comments
        </button>
      )}
      <form className="social-new-comment" onSubmit={submit}>
        <input
          aria-label="Write a comment"
          placeholder="Write a comment..."
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={2000}
        />
        <button type="submit" disabled={!text.trim() || busy}>
          Post
        </button>
      </form>
      {error && (
        <p className="social-error" role="alert">
          {error}
        </p>
      )}
      {reportCommentId && (
        <ReportContentDialog commentId={reportCommentId} onClose={() => setReportCommentId(null)} />
      )}
    </section>
  )
}

const REPORT_REASONS = [
  ['spam', 'Spam or misleading content'],
  ['harassment', 'Harassment or bullying'],
  ['hate', 'Hate speech or discrimination'],
  ['inappropriate', 'Inappropriate or offensive content'],
  ['false_information', 'False or misleading information'],
  ['impersonation', 'Impersonation or fake account'],
  ['privacy', 'Privacy violation'],
  ['other', 'Other'],
]

export function ReportContentDialog({ postId, commentId, onClose }) {
  const target = commentId ? 'comment' : 'post'
  const [reason, setReason] = useState('')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape' && !busy) onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose, busy])
  async function submit(event) {
    event.preventDefault()
    if (!reason || (reason === 'other' && !description.trim())) return
    setBusy(true)
    try {
      await requestJson(
        commentId ? `/api/comments/${commentId}/report` : `/api/posts/${postId}/report`,
        'POST',
        { reason, description },
      )
      setSuccess(true)
      setError('')
    } catch (cause) {
      setError(cause.message)
    } finally {
      setBusy(false)
    }
  }
  return createPortal(
    <div
      className="social-report-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose()
      }}
    >
      <section
        className="social-report-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-title"
      >
        <header>
          <h2 id="report-title">Report {target}</h2>
          <button type="button" aria-label="Cancel report" onClick={onClose}>
            ×
          </button>
        </header>
        {success ? (
          <div className="social-report-body">
            <p role="status">Report sent. Thank you for helping keep NPUAverse safe.</p>
            <button className="post-modal-submit-btn" type="button" onClick={onClose}>
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={submit}>
            <div className="social-report-body">
              <p>What is the issue with this {target}?</p>
              {REPORT_REASONS.map(([value, label]) => (
                <label key={value}>
                  <input
                    type="radio"
                    name="report-reason"
                    value={value}
                    checked={reason === value}
                    onChange={() => setReason(value)}
                  />
                  {label}
                </label>
              ))}
              <label className="social-report-description">
                {reason === 'other' ? 'Explain the issue' : 'Additional details (optional)'}
                <textarea
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  maxLength={2000}
                  rows={3}
                  placeholder={`Share any details that will help us review this ${target}`}
                />
              </label>
              {error && (
                <p className="social-error" role="alert">
                  {error}
                </p>
              )}
            </div>
            <footer>
              <button type="button" onClick={onClose}>
                Cancel
              </button>
              <button
                type="submit"
                className="post-modal-submit-btn"
                disabled={busy || !reason || (reason === 'other' && !description.trim())}
              >
                {busy ? 'Sending...' : 'Send Report'}
              </button>
            </footer>
          </form>
        )}
      </section>
    </div>,
    document.body,
  )
}
