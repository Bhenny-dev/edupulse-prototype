import { CalendarClock } from 'lucide-react'

const localTime = value => new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export default function ClassUpcomingCard({ items, emptyMessage, formatDate = localTime }) {
  return <section className="card" aria-label="Upcoming">
    <div className="card-header"><h2><CalendarClock size={16} aria-hidden="true" /> Upcoming</h2></div>
    <div className="card-body">{items.length ? items.slice(0, 4).map(item => <p key={item.key} className="text-sm"><strong><time dateTime={item.at}>{formatDate(item.at)}</time></strong><br />{item.text}</p>) : <p className="text-sm text-muted">{emptyMessage}</p>}</div>
  </section>
}
