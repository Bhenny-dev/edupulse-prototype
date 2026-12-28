import { Spinner } from '../ui/LoadingFeedback'
import { useState } from 'react'
import { X, Copy, Check } from 'lucide-react'
import ModalLayer from '../ui/ModalLayer'
import PageModal from '../ui/PageModal'
import GlassIcon from '../ui/GlassIcon'
import SummaryCard from '../ui/SummaryCard'
import { Table } from './AcademicUI'

const TONES = ['sky', 'purple', 'green', 'amber', 'red']
/** Page summary cards; each item may name its own tone. */
export function DeanCards({ items }) {
  return <div className="kpi-grid mb-24">{items.map((item, index) => <SummaryCard key={item.label} color={`var(--${item.tone || TONES[index % 4]}-500)`} {...item} />)}</div>
}

export function DeanFeedback({ action }) {
  if (action.error) return <div role="alert" className="connected-pulse-warning mb-16">{action.error}</div>
  if (action.busy) return <p role="status" className="text-sm text-muted mb-16"><Spinner />{action.busy}…</p>
  if (!action.notice) return null
  return <div role="status" className="dean-notice mb-16"><div>{action.notice.text}</div>{action.notice.secret && <SecretLine label={action.notice.secretLabel} value={action.notice.secret} />}<button className="btn btn-ghost btn-sm" onClick={() => action.setNotice(null)}>Dismiss</button></div>
}

function SecretLine({ label = 'Initial password', value }) {
  const [copied, setCopied] = useState(false)
  return <p className="dean-secret">{label}: <code>{value}</code> <button className="btn btn-ghost btn-sm" onClick={async () => { try { await navigator.clipboard.writeText(value); setCopied(true) } catch { setCopied(false) } }} aria-label={`Copy ${label.toLowerCase()}`}>{copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}{copied ? 'Copied' : 'Copy'}</button><span className="text-xs text-muted">Share it privately. It is not shown again.</span></p>
}

export function DeanDialog({ title, subtitle, icon, tone = 'sky', onClose, children, footer, size = 'wide', label }) {
  if(size==='page')return <PageModal title={<span className="dean-page-modal-title">{icon&&<GlassIcon icon={icon} color={`var(--${tone}-500)`} size="sm"/>}{title}</span>} subtitle={subtitle} label={label||title} onClose={onClose} className="dean-record-dialog dean-dialog-page" bodyClassName="dean-dialog-body" footer={footer||<button className="btn btn-secondary" onClick={onClose}>Close</button>}>{children}</PageModal>
  return <ModalLayer onDismiss={onClose} onClick={onClose}>
    <section className={`modal-content dean-record-dialog dean-dialog-${size}`} role="dialog" aria-modal="true" aria-label={label || title} onClick={event => event.stopPropagation()}>
      <div className="modal-header"><div className="dean-dialog-title">{icon && <GlassIcon icon={icon} color={`var(--${tone}-500)`} size="sm" />}<div><h2>{title}</h2>{subtitle && <p className="text-sm text-muted mt-8">{subtitle}</p>}</div></div><button className="modal-close" onClick={onClose} aria-label={`Close ${label || title}`}><X size={20} /></button></div>
      <div className="dean-dialog-body">{children}</div>
      <div className="modal-footer">{footer || <button className="btn btn-secondary" onClick={onClose}>Close</button>}</div>
    </section>
  </ModalLayer>
}

export function ConfirmDialog({ title, children, confirmLabel, danger, busy, onConfirm, onClose }) {
  return <DeanDialog title={title} onClose={onClose} size="narrow" footer={<><button className="btn btn-secondary" onClick={onClose} disabled={Boolean(busy)}>Cancel</button><button aria-busy={Boolean(busy)} className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} disabled={Boolean(busy)}>{Boolean(busy) && <Spinner />}{busy ? `${busy}…` : confirmLabel}</button></>}>
    <div className="dean-confirm">{children}</div>
  </DeanDialog>
}

export function StatusBadge({ status }) {
  return <span className={`dean-status dean-status-${status}`}>{status === 'suspended' ? 'Suspended' : 'Active'}</span>
}

export function Pager({ page, pages, onPage, total, label }) {
  if (pages <= 1) return null
  return <nav className="dean-pager" aria-label={`${label} pages`}><button className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button><span className="text-sm text-muted">Page {page} of {pages} · {total} {label}</span><button className="btn btn-secondary btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button></nav>
}

const PAGE_ROWS = 50
/** The shared table, 50 rows at a time: a whole college of students or attempts locks the browser when drawn at once. A row may be a function, so only the visible rows are prepared. */
export function PagedTable({ rows, label, ...table }) {
  const [page, setPage] = useState(1)
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_ROWS)), shown = Math.min(page, pages)
  return <><Table {...table} rows={rows.slice((shown - 1) * PAGE_ROWS, shown * PAGE_ROWS).map(row => typeof row === 'function' ? row() : row)} /><Pager page={shown} pages={pages} onPage={setPage} total={rows.length} label={label} /></>
}

export function UploadButton({ label, onFile, onFiles, disabled, accept = '.csv,.tsv,.txt,.xlsx,.xls' }) {
  return <label className={`btn btn-secondary btn-sm dean-upload${disabled ? ' disabled' : ''}`} aria-disabled={disabled || undefined}>{label}<input type="file" accept={accept} multiple={Boolean(onFiles)} disabled={disabled} onChange={event => { const files = [...(event.target.files || [])]; event.target.value = ''; if (onFiles) { if (files.length) onFiles(files) } else if (files[0]) onFile(files[0]) }} /></label>
}

// The Program Coordinator's records carry no assessment attempts or material opens, so those columns are not shown.
const ACTIVITY = new Set(['Assessments taken', 'Materials opened', 'Assessment attempts', 'Material opens', 'Average raw score'])
export function ActivityTable({ scores = true, headers, rows, ...props }) {
  if (scores) return <Table headers={headers} rows={rows} {...props} />
  const keep = headers.map((header, index) => ACTIVITY.has(header) ? -1 : index).filter(index => index >= 0)
  return <Table headers={keep.map(index => headers[index])} rows={rows.map(row => keep.map(index => row[index]))} {...props} />
}
