import { Megaphone } from 'lucide-react'
import { LinkCard } from './LinkAttachments'

const formatAnnouncementDate = value => value
  ? new Date(value).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Manila' })
  : 'Date unavailable'

/** Shared announcement card used by the instructor and student class Streams. */
export default function ClassAnnouncement({
  post,
  authorName,
  topicTitle,
  showAudience = false,
  actions,
  highlighted = false,
}) {
  const titleId = `announcement-title-${post.id}`

  return <article
    tabIndex={-1}
    id={`announcement-${post.id}`}
    className={`class-post${highlighted ? ' is-highlighted' : ''}`}
    aria-labelledby={titleId}
  >
    <header className="class-post-header">
      <span className="class-avatar" aria-hidden="true"><Megaphone size={16} /></span>
      <div>
        <h3 id={titleId}>{post.title}</h3>
        <span className="text-sm text-muted">
          {authorName || 'Course instructor'}{' \u00b7 '}<time dateTime={post.created_at}>{formatAnnouncementDate(post.created_at)}</time>
          {post.updated_at && post.updated_at !== post.created_at ? ' (edited)' : ''}
        </span>
      </div>
      {actions}
    </header>
    {(showAudience || post.week) && <div className="class-post-meta">
      {showAudience && <span className="class-chip">{post.block ? `Block ${post.block}` : 'All block sections'}</span>}
      {post.week && <span className="class-chip">{post.placement === 'before' ? 'Before ' : ''}{topicTitle ? `${topicTitle}\u00b7 Week ${post.week}` : `Week ${post.week}`}</span>}
    </div>}
    {post.body && <p className="class-post-body">{post.body}</p>}
    {post.attachments?.length > 0 && <div className="class-links">
      {post.attachments.map((link, index) => <LinkCard key={link.url + index} link={link} />)}
    </div>}
  </article>
}
