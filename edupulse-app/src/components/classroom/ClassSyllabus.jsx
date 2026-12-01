import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, Eye, FileText } from 'lucide-react'
import PageModal from '../ui/PageModal'
import RetainedFileViewer from '../syllabus/RetainedFileViewer'
import { outlineSpans } from '../../utils/outlineSections'
import { downloadApprovedFile } from '../../utils/syllabusFiles'
import { useWorkspace, useWorkspaceViewState } from '../../context/WorkspaceContext'
import { aiRequest } from '../../lib/aiClient'
import { populationSyllabusFile } from '../../utils/populationSyllabusFile'
import { LoadingStatus } from '../ui/LoadingFeedback'
import '../syllabus/approved-syllabus-intake.css'
import './classroom.css'

const size = bytes => bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`

/**
 * The Syllabus of one class: only the approved file the instructor uploaded and the course outline read from it.
 * Teaching Materials and Assessments are built from that outline. Uploading, sharing and drafting syllabi happen on
 * the Syllabus page; the links here only send the instructor there.
 */
export default function ClassSyllabus({ course, syllabus, onOpenMaterials }) {
  const { loading, mode } = useWorkspace()
  const [reader, setReader] = useWorkspaceViewState(`class-syllabus-file:${course.id}`, null)
  if (!syllabus) return <section className="class-empty" aria-label="No approved syllabus">
    <span className="class-empty-mark" aria-hidden="true"><FileText size={36} /></span>
    <h2>No approved syllabus for this class yet</h2>
    <p>Upload the approved syllabus of {course.code} on the Syllabus page. It links to this class by its course code, and its outline is the reference for Teaching Materials and Assessments.</p>
    <div className="class-empty-actions"><Link className="btn btn-primary" to="/syllabus?tab=mine">Open Syllabus</Link></div>
  </section>
  const generated = populationSyllabusFile(syllabus)
  const uploaded = generated ? null : syllabus.approvedFile
  const reference = syllabus.localSyllabusReference
  const file = uploaded || reference
  const outline = syllabus.extractedCourseOutline || syllabus.courseOutline || []
  const readerKey = file ? `${syllabus.id}:${file.sha256}` : null
  const closeReader = () => setReader(null)
  const outlineLabel = generated ? 'Class course outline' : 'Extracted course outline'
  const rows = outlineSpans(outline)
  const title = `${syllabus.courseCode} — ${syllabus.courseTitle}`
  return <div className="class-syllabus">
    <div className="class-section-heading"><h2>Syllabus</h2><Link className="btn btn-secondary btn-sm" to="/syllabus?tab=mine">Manage syllabi in Syllabus</Link></div>
    <p className="text-sm text-muted mb-16">The original syllabus file and the outline used to plan Teaching Materials &amp; Assessments.</p>
    <section className="card mb-16" aria-label="Uploaded syllabus"><div className="card-header"><h3>Uploaded syllabus</h3></div><div className="card-body">
      {file ? <div className="approved-intake-heading"><div><strong>{file.name}</strong><p className="text-sm text-muted">{title}{uploaded ? (file.size ? ` · ${size(file.size)}` : '') : ` · Source AY ${reference.academicYear}`}</p></div>
        <div className="approved-intake-actions"><button type="button" className="btn btn-secondary btn-sm" onClick={() => setReader(readerKey)}><Eye size={15} aria-hidden="true" />{uploaded ? 'View uploaded file' : 'View original file'}</button>{uploaded && <button type="button" className="btn btn-ghost btn-sm" onClick={() => downloadApprovedFile(file)}><Download size={15} aria-hidden="true" />Download</button>}</div></div>
        : <p className="text-sm text-muted">No original file is available for this class. The saved class outline is shown below.</p>}
    </div></section>
    <section className="card" aria-label={outlineLabel}><div className="card-header"><h3>{outlineLabel} <span className="text-muted">· {outline.length} {outline.length === 1 ? 'week' : 'weeks'}</span></h3></div><div className="card-body">
      {rows.length ? <div className="approved-intake-table" tabIndex={0} role="region" aria-label={generated ? 'Saved class course outline' : 'Course outline read from the uploaded syllabus'}><table className="approved-outline-table"><thead><tr><th>Week</th><th>Learning outcomes</th><th>Contents</th><th>Teaching-Learning Activities</th><th>Assessments</th></tr></thead><tbody>
        {rows.map(({ label, exam, section: row }) => <tr key={`${label}-${row.id}`}><td>{label}{exam && <span className="text-sm text-muted"> Exam</span>}</td><td>{row.ilos || 'Not extracted'}</td><td><ul>{row.contents?.map((text, index) => <li key={index}>{text}</li>)}</ul></td><td>{row.activities}<ul>{row.teachingMaterials?.map((text, index) => <li key={index}>{text}</li>)}</ul></td><td>{row.assessments}<ul>{row.assessmentTypes?.map((text, index) => <li key={index}>{text}</li>)}</ul></td></tr>)}
      </tbody></table></div> : <p className="text-sm text-muted">No course outline was extracted from this syllabus.</p>}
      <div className="class-composer-actions mt-16"><button type="button" className="btn btn-primary btn-sm" onClick={onOpenMaterials}>Open Teaching Materials & Assessments</button></div>
    </div></section>
    {file && reader === readerKey && !loading && mode && <PageModal title={title} label="Uploaded syllabus" closeLabel="Close uploaded syllabus" onClose={closeReader} className="class-syllabus-reader" subtitle={uploaded ? undefined : `Original syllabus · Source AY ${reference.academicYear}`} bodyClassName="reader-page-body">
      {uploaded ? <RetainedFileViewer key={readerKey} file={uploaded} showTitle={false} title={title} onBack={closeReader} />
        : <LocalSyllabusReader key={readerKey} syllabusId={syllabus.id} reference={reference} title={title} onBack={closeReader} />}
    </PageModal>}
  </div>
}

function LocalSyllabusReader({ syllabusId, reference, title, onBack }) {
  const [retry, setRetry] = useState(0)
  const [result, setResult] = useState(null)
  const checksum = reference.sha256
  useEffect(() => {
    const controller = new AbortController()
    aiRequest('workspace', 'GET', undefined, controller.signal, { query: { originalSyllabus: syllabusId, checksum } })
      .then(file => {
        if (file.sha256 !== checksum || !file.base64) throw new Error('The returned file did not match this syllabus.')
        if (!controller.signal.aborted) setResult({ file })
      })
      .catch(error => {
        if (!controller.signal.aborted) setResult({ error: error.message })
      })
    return () => controller.abort()
  }, [checksum, retry, syllabusId])
  if (result?.file) return <RetainedFileViewer file={result.file} showTitle={false} title={title} onBack={onBack} downloadLabel="Download original PDF" />
  if (!result) return <LoadingStatus label="Opening the original syllabus..." />
  return <div className="retained-viewer-error">
    <p role="alert">{result.error}</p>
    <button type="button" className="btn btn-secondary" onClick={() => { setResult(null); setRetry(attempt => attempt + 1) }}>Retry</button>
  </div>
}
