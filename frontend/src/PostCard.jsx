import { createElement } from 'react'
import { QuizCard, PostAttachments } from './PostFeatures.jsx'
import { PostComments } from './SocialFeatures.jsx'
import './PostCard.css'

const mentionPattern = /@([a-zA-Z0-9._%+-]+@polytechnic\.am)/gi

function PostText({ text, mentions = [], onOpenProfile }) {
  const people = new Map(mentions.map((person) => [person.email.toLowerCase(), person]))

  return String(text || '')
    .split(mentionPattern)
    .map((part, index) => {
      if (index % 2 === 0) return part

      const person = people.get(part.toLowerCase())
      return person ? (
        <button
          className="post-mention"
          key={`${part}-${index}`}
          type="button"
          onClick={() => onOpenProfile(person.id)}
        >
          @{person.name || part}
        </button>
      ) : (
        `@${part}`
      )
    })
}

export default function PostCard({
  post,
  currentUserId,
  currentUserAvatar,
  focused,
  menuOpen,
  copied,
  commentsOpen,
  shareOpen,
  ShareDialog,
  onMenu,
  onSave,
  onCopy,
  onReport,
  onDelete,
  onLike,
  onComments,
  onCommentAdded,
  onShare,
  onSendShare,
  onCloseShare,
  onQuizSubmitted,
  onOpenProfile,
}) {
  const avatar = post.authorId === currentUserId ? currentUserAvatar : post.authorAvatar

  return (
    <article id={`post-${post.id}`} className={`post-card ${focused ? 'post-card-focused' : ''}`}>
      <div className="post-header">
        <div className="post-author">
          <img
            className="author-avatar"
            src={avatar && !avatar.startsWith('#') ? avatar : '/assets/images/student.png'}
            alt=""
            onError={(event) => {
              event.currentTarget.src = '/assets/images/student.png'
            }}
          />
          <div className="author-info">
            <span className="author-name">{post.author}</span>
            <span className="post-time">
              {post.time}
              {post.audience && post.audience !== 'Anyone' ? ` · ${post.audience}` : ''}
            </span>
          </div>
        </div>
        <div className="post-menu-wrap">
          <button
            className="post-menu"
            type="button"
            aria-label="More post options"
            aria-expanded={menuOpen}
            onClick={onMenu}
          >
            <img src="/assets/icons/menu-dots.svg" alt="" width="24" height="24" />
          </button>
          {menuOpen && (
            <>
              <div className="post-menu-dismiss" onClick={onMenu} />
              <div className="post-menu-dropdown">
                <button className="post-menu-item" type="button" onClick={onSave}>
                  <img src="/assets/icons/save.svg" alt="" width="20" height="20" />
                  {post.savedByMe ? 'Remove saved post' : 'Save Post'}
                </button>
                <button className="post-menu-item" type="button" onClick={onCopy}>
                  <img src="/assets/icons/copy.svg" alt="" width="20" height="20" />
                  {copied ? 'Copied!' : 'Copy Link'}
                </button>
                <button className="post-menu-item" type="button" onClick={onReport}>
                  <img src="/assets/icons/report.svg" alt="" width="20" height="20" />
                  Report Post
                </button>
                {post.authorId === currentUserId && (
                  <button className="post-menu-item" type="button" onClick={onDelete}>
                    <img src="/assets/icons/trash.svg" alt="" width="20" height="20" />
                    Delete post
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="post-content">
        {post.content === 'announcement' && <div className="announcement-badge">ANNOUNCEMENT</div>}
        {post.text && (
          <p className="post-body-text">
            <PostText text={post.text} mentions={post.mentions} onOpenProfile={onOpenProfile} />
          </p>
        )}
        {post.content === 'quiz' && (
          <QuizCard post={post} currentUserId={currentUserId} onSubmitted={onQuizSubmitted} />
        )}
        <PostAttachments attachments={post.attachments || []} />
        {!post.attachments?.length && post.image && (
          <img className="post-announcement-image" src={post.image} alt="Post attachment" />
        )}
      </div>

      <div className="post-footer">
        {[
          ['hands-clapping', 'Like', post.likes, post.likedByMe, onLike],
          ['comment-alt', 'Comment', post.comments, commentsOpen, onComments],
          ['paper-plane-top', 'Share', null, shareOpen, onShare],
        ].map(([icon, label, count, active, action]) => (
          <button
            key={icon}
            className={`post-action ${active ? 'post-action-active' : ''}`}
            type="button"
            aria-label={`${label}${count ? ` (${count})` : ''}`}
            aria-pressed={Boolean(active)}
            onClick={action}
          >
            <img src={`/assets/icons/${icon}.svg`} alt="" width="20" height="20" />
            <span>
              {label}
              {count ? ` · ${count}` : ''}
            </span>
          </button>
        ))}
      </div>

      {commentsOpen && (
        <PostComments
          postId={post.id}
          postAuthorId={post.authorId}
          onCountChange={onCommentAdded}
          currentUserId={currentUserId}
          currentUserAvatar={currentUserAvatar}
        />
      )}
      {shareOpen &&
        createElement(ShareDialog, {
          post,
          author: post.author,
          onClose: onCloseShare,
          onSend: onSendShare,
        })}
    </article>
  )
}
