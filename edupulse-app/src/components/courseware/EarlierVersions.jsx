import { useState } from 'react'
import PageModal from '../ui/PageModal'
import ModalLayer from '../ui/ModalLayer'
import { Spinner } from '../ui/LoadingFeedback'
import DocumentViewer from './DocumentViewer'
import ReadOnlyAssessment from './ReadOnlyAssessment'
import { sourceCount } from '../../lib/rag/draftPassages'

const savedOn = iso => new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(iso))

/** The texts an item had before the AI changed it. `view` is null, the id of the version being read, or `restore:` and an id while a delivered item asks first. */
export default function EarlierVersions({ item, locked = '', disabled = false, view, onView, onRestore, onClose }) {
  const [busy, setBusy] = useState(''), [error, setError] = useState(''), [notice, setNotice] = useState('')
  const versions = item.versions || [], find = id => versions.find(version => version.id === id)
  const asking = view?.startsWith('restore:') ? find(view.slice(8)) : null, reading = asking ? null : find(view)
  const delivered = ['published', 'hidden'].includes(item.status), title = item.content.title || item.title
  const restore = async version => {
    setBusy(version.id); setError(''); setNotice('')
    try { await onRestore(version.id); onView(null); setNotice('Restored as a draft. Check it again before you deliver it. The text it replaced is kept here.') }
    catch (failure) { onView(null); setError(failure.message) }
    finally { setBusy('') }
  }
  const restoreButton = version => !locked && <button type="button" className="btn btn-primary btn-sm" aria-label={`Restore the version of ${savedOn(version.savedAt)}`} aria-busy={busy === version.id} disabled={disabled || Boolean(busy)} onClick={() => delivered ? onView(`restore:${version.id}`) : void restore(version)}>{busy === version.id && <Spinner />}Restore</button>
  return <PageModal title="Earlier versions" subtitle={reading ? `${reading.title} · ${savedOn(reading.savedAt)}` : title} closeLabel="Close earlier versions" closeDisabled={Boolean(busy)} onClose={onClose} bodyClassName={reading ? 'reader-page-body' : ''}>
    {reading ? <>
      <div className="reader-notice"><p className="text-sm text-muted">{[reading.note, sourceCount(reading.content)].filter(Boolean).join(' · ')}</p>
        <div><button type="button" className="btn btn-secondary btn-sm" onClick={() => onView(null)}>Back to earlier versions</button> {restoreButton(reading)}</div></div>
      {reading.content.questions ? <ReadOnlyAssessment key={reading.id} content={reading.content} /> : <DocumentViewer key={reading.id} content={{ ...reading.content, title: reading.title }} embedded readOnly />}
    </> : <>
      <p className="text-sm text-muted">{locked || 'The text this item had before each AI change, newest first. Restoring brings one back as a draft and keeps the text it replaces.'}</p>
      {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
      {versions.length ? <ol className="earlier-versions" aria-label="Earlier versions">{versions.map(version => <li key={version.id} className="instructor-sequence-item">
        <div className="instructor-sequence-heading"><strong>{savedOn(version.savedAt)}</strong><span className="text-sm text-muted">{version.note}</span></div>
        <div className="instructor-topic-actions"><button type="button" className="btn btn-secondary btn-sm" aria-label={`View the version of ${savedOn(version.savedAt)}`} onClick={() => { setNotice(''); onView(version.id) }}>View</button>{restoreButton(version)}</div>
      </li>)}</ol> : <p>No earlier version is kept.</p>}
    </>}
    {asking && delivered && <ModalLayer onDismiss={busy ? undefined : () => onView(null)}><section className="modal-content" role="dialog" aria-modal="true" aria-label="Prepare draft revision"><h2>Prepare draft revision</h2>
      <p>{title} will be unavailable to students while you revise and check it. Recorded scores and reading history stay saved.</p>
      <button type="button" className="btn btn-primary" aria-busy={Boolean(busy)} disabled={disabled || Boolean(busy)} onClick={() => void restore(asking)}>{busy && <Spinner />}Restore as draft revision</button>
      <button type="button" className="btn btn-secondary" disabled={Boolean(busy)} onClick={() => onView(null)}>Cancel</button></section></ModalLayer>}
  </PageModal>
}
