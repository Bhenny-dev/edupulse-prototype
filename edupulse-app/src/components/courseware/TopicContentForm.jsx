import { useEffect, useRef, useState } from 'react'
import { Sparkles, Paperclip, Link as LinkIcon } from 'lucide-react'
import { useAI } from '../../context/AIContext'
import { useWorkspace } from '../../context/WorkspaceContext'
import { readAssessmentMaterials, uploadTeachingFile } from '../../utils/teachingFiles'
import { generateWeekDraft } from '../../utils/aiCourseware'
import { aggregateSections } from '../../utils/outlineSections'
import { jsonValue } from '../../utils/jsonValue'
import { linkAttachment, linkProvider } from '../../utils/classroom'
import { ASSESSMENT_FORMATS, requestedAssessmentFormat, writtenFormat } from '../../data/assessmentFormats'
import { assessmentCoverage, topicEntries, weekTopics, teachingOrder, topicOverall } from '../../utils/instructorCourses'
import AssessmentEditor from './AssessmentEditor'
import { passageKey } from '../../lib/rag/draftPassages'
import { LoadingProgress, LoadingStatus, Spinner } from '../ui/LoadingFeedback'
import ModalLayer from '../ui/ModalLayer'
import PageModal from '../ui/PageModal'

const SAVING_DRAFT = 'Saving draft…'
const STOPPING_GENERATION = 'Stopping generation…'

export default function TopicContentForm({ syllabus, week, topic, entries, type, afterId, overall = false, generate = false, onSaved, onClose, onAttachSources }) {
  const { commit } = useWorkspace(), [mode, setMode] = useState(generate ? 'generate' : type === 'assessment' ? 'manual' : 'document')
  const ai = useAI()
  const [title, setTitle] = useState(''), [body, setBody] = useState(''), [url, setUrl] = useState(''), [files, setFiles] = useState([])
  const [submissionBin, setSubmissionBin] = useState(false), [advancedReading, setAdvancedReading] = useState(false)
  const uploaded = useRef(new WeakMap())
  const [format, setFormat] = useState(requestedAssessmentFormat(topic.assessmentTypes.join('; ')) || '')
  const [status, setStatus] = useState(''), [error, setError] = useState(''), [manual, setManual] = useState(null)
  const [pendingDraft, setPendingDraft] = useState(null)
  const [dismiss, setDismiss] = useState(null)
  // R-I6: insufficient source context is a choice for the instructor, never a dead end.
  const [limited, setLimited] = useState(''), allowLimited = useRef(false)
  const [questionTotal, setQuestionTotal] = useState('50'), [batchProgress, setBatchProgress] = useState(null)
  const controller = useRef(null), mounted = useRef(true), locked = useRef(false)
  const busy = Boolean(status)
  const inputsLocked = busy || Boolean(pendingDraft)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; controller.current?.abort() } }, [])
  const regular = entries.filter(item => item !== topicOverall(entries) && !item.content.overallSubmission)
  const insertAt = afterId ? regular.findIndex(item => item.id === afterId) + 1 : regular.length
  const prefix = regular.slice(0, insertAt)
  const coveredIds = afterId ? [afterId] : assessmentCoverage(prefix, undefined, overall)
  const covered = (overall ? regular.filter(item => item.type !== 'assessment' && !item.content.submissionOnly) : regular.filter(item => coveredIds.includes(item.id)))
  const [coverageMode, setCoverageMode] = useState(afterId ? 'material' : overall ? 'overall' : 'selected')
  const materials = regular.filter(item => item.type !== 'assessment' && !item.content.submissionOnly && !['hidden'].includes(item.status))
  const [selectedIds, setSelectedIds] = useState(() => new Set(covered.map(item => item.id)))
  const assessmentMaterials = coverageMode === 'selected' ? materials.filter(item => selectedIds.has(item.id)) : coverageMode === 'overall' ? materials : covered
  const context = type === 'assessment' ? [topic.assessments, topic.assessmentTypes.join(', ')].filter(Boolean).join('\n') : topic.activities || topic.contents.join('\n')
  const hasEdits = Boolean(pendingDraft || manual || title.trim() || body.trim() || url.trim() || files.length || submissionBin || advancedReading ||
    format !== (requestedAssessmentFormat(topic.assessmentTypes.join('; ')) || '') || questionTotal !== '50' ||
    coverageMode !== (afterId ? 'material' : overall ? 'overall' : 'selected') ||
    covered.some(item => !selectedIds.has(item.id)) || selectedIds.size !== covered.length)
  const canStop = mode === 'generate' && busy && status !== SAVING_DRAFT && status !== STOPPING_GENERATION
  const requestDismiss = (leave = onClose) => {
    const active = controller.current && !controller.current.signal.aborted
    if (locked.current && !active) return
    if (active || hasEdits) setDismiss({ leave })
    else leave()
  }
  const stop = () => {
    controller.current?.abort()
    setStatus(STOPPING_GENERATION)
  }
  const checkProvider = async signal => {
    if (ai.ready) return
    const health = await ai.refresh(signal)
    if (!health.ready) throw new Error(health.message || 'Connect a hosted provider in AI settings, then retry.')
  }
  const prepareDraft = content => {
    if (type === 'assessment' && !content.fileAssessment && (!content.questions?.length || content.questions.some(question => !question.text?.trim() || !writtenFormat(question.responseFormat || question.type || 'multiple_choice') && question.options?.some(option => !(typeof option === 'string' ? option : option.text)?.trim())))) throw new Error('Complete every assessment question and its choices before saving.')
    if (type === 'assessment' && coverageMode === 'overall' && entries.some(item => item.content?.overallAssessment && item.status !== 'hidden')) throw new Error('This topic already has an overall assessment.')
    const id = crypto.randomUUID(), before = prefix.length ? teachingOrder(prefix.at(-1)) : -1024, next = regular[insertAt] ? teachingOrder(regular[insertAt]) : before + 2048
    const position = type === 'assessment' && coverageMode === 'overall' ? 1_000_000_000 : (before + next) / 2
    const expected = jsonValue(entries.map(item => ({ id: item.id, content: item.content, position: item.position })))
    const placement = type === 'assessment' ? { overallAssessment: coverageMode === 'overall', coverage: { materialIds: assessmentMaterials.map(item => item.id) }, ...(coverageMode === 'selected' ? { customCoverage: true } : {}) } : {}
    const draft = { ...content, ...placement, ...(afterId && coverageMode === 'material' ? { afterMaterialId: afterId } : {}), ...(type === 'assessment' && (submissionBin || content.attachments?.some(file => file.path)) ? { submissionBin: true } : {}), ...(advancedReading && type === 'material' ? { advancedReading: true } : {}), courseItemId: id, courseTopicId: topic.id, outlineSectionId: topic.id, teachingOrder: position }
    const entry = { syllabusId: syllabus.id, week, position, type, status: 'draft', title: content.title, content: draft, createdAt: new Date().toISOString() }
    const update = data => {
      const current = data.syllabi.find(item => item.id === syllabus.id)
      if (!current || current.suspended || current.status === 'archived' || jsonValue(current.courseOutline) !== jsonValue(syllabus.courseOutline) || jsonValue([current.books,current.onlineReferences]) !== jsonValue([syllabus.books,syllabus.onlineReferences])) throw new Error('The outline changed. Reopen the current topic before saving.')
      const weekItems = Object.entries(data.content).filter(([, item]) => item.syllabusId === syllabus.id && item.week === week && item.content && !item.generationCheckpoint).map(([itemId,item]) => ({ ...item, id: itemId }))
      const existing = topicEntries(weekItems, topic.id, weekTopics(current.courseOutline.find(row => row.week === week)).length === 1).map(item => ({ id: item.id, content: item.content, position: item.position }))
      if (jsonValue(existing) !== expected) throw new Error('Teaching content changed while this draft was being prepared. Reopen the topic and review its current materials.')
      return { ...data, content: { ...data.content, [id]: entry } }
    }
    return { id, update }
  }
  const persist = async ({ id, update }) => {
    if (!mounted.current) throw new Error('The editor was closed. No new courseware was added.')
    await commit(update)
    onSaved(id)
  }
  const save = async event => {
    event.preventDefault()
    if (locked.current) return
    locked.current = true
    setError('')
    setLimited('')
    const generating = mode === 'generate' && !pendingDraft
    if (generating) controller.current = new AbortController()
    const signal = controller.current?.signal
    setStatus(generating ? 'Checking AI availability…' : 'Preparing draft…')
    const saveGenerated = async content => {
      signal.throwIfAborted()
      controller.current = null
      setDismiss(null)
      setStatus(SAVING_DRAFT)
      // The draft ID, time and topic comparison stay fixed across save retries.
      const prepared = prepareDraft(content)
      setPendingDraft(prepared)
      await persist(prepared)
    }
    try {
      if (pendingDraft) {
        setStatus(SAVING_DRAFT)
        await persist(pendingDraft)
        return
      }
      if (type === 'assessment' && mode === 'generate' && !assessmentMaterials.length) throw new Error('Add teaching materials before an assessment so its coverage is clear.')
      if (type === 'assessment' && coverageMode === 'selected' && materials.length && !assessmentMaterials.length) throw new Error('Select the teaching materials covered by this assessment.')
      if (afterId && !materials.some(item => item.id === afterId && item.type !== 'assessment' && !item.content.submissionOnly)) throw new Error('The selected teaching material is no longer in this topic.')
      const heading = (title.trim() || `${topic.title}${type === 'assessment' ? overall ? ' — overall assessment' : ' — assessment' : type === 'submission' ? ' — submission bin' : ' — teaching material'}`).slice(0,240)
      if (generating) {
        await checkProvider(signal)
        signal.throwIfAborted()
        const row = syllabus.courseOutline.find(item => item.week === week)
        const scopedTopic = { ...topic, ...(type === 'assessment' && format ? { assessmentTypes: [ASSESSMENT_FORMATS.find(item => item.id === format).label] } : {}) }
        const scopedSyllabus = { ...syllabus, courseOutline: syllabus.courseOutline.map(item => item.week === week ? aggregateSections(item, [scopedTopic]) : item) }
        if (type === 'assessment') setStatus('Reading covered teaching materials…')
        const source = type === 'assessment' ? await readAssessmentMaterials(assessmentMaterials, signal) : null
        signal.throwIfAborted()
        if (source && !source.text.trim()) throw new Error('Add readable teaching text or a readable teaching file before generating this assessment.')
        const instruction = `${body.trim() || context}\n${source ? 'Write questions whose answers can be supported by the supplied teaching materials.' : 'Generate the teaching material from this topic and its teaching-learning activities.'}`
        const options = { ...(allowLimited.current ? { allowLimitedSources: true } : {}), skipTypes: source ? ['material', 'activity'] : ['assessment', 'activity'], ...(source ? { topicAssessment: true, generatedTeaching: source.text, teachingLocations: source.locations } : {}) }
        const unread = source?.unavailable.length ? 'Some teaching attachments could not be read. Check that the draft can be answered from the readable materials.' : ''
        if (type !== 'assessment') {
          setStatus('Preparing teaching material…')
          const result = await generateWeekDraft(scopedSyllabus, row.week, signal, instruction, {
            ...options,
            onProgress: (_done, _total, step) => setStatus(step === 'sources' ? 'Reading syllabus sources…' : 'Generating teaching material…'),
          })
          signal.throwIfAborted()
          const created = result.items.find(item => item.type === type)
          if (!created) throw new Error('The requested draft was not completed. Existing content was preserved.')
          const ai = unread ? { ...created.content.ai, warning: [created.content.ai?.warning, unread].filter(Boolean).join(' ') } : created.content.ai
          await saveGenerated({ ...created.content, title: heading, ai }); return
        }
        // R-I7 (G10): build the requested number of items in validated batches of up to 10. Each batch is told the
        // existing stems, duplicates are dropped, and the items already checked are kept if a later batch fails.
        const target = Math.min(200, Math.max(3, Number(questionTotal) || 50)), seen = new Set(), questions = [], passages = []
        const stem = text => String(text || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
        let first = null, failure = null, stalled = 0, batchNumber = 0, duplicates = 0
        while (questions.length < target && stalled < 2) {
          const batch = Math.min(10, Math.max(3, target - questions.length))
          const avoid = questions.slice(-25).map(question => `- ${String(question.text).slice(0, 90)}`).join('\n')
          batchNumber++
          setStatus(`Generating and checking batch ${batchNumber}…`)
          setBatchProgress({ accepted: questions.length, target, duplicates })
          let created
          try {
            const result = await generateWeekDraft(scopedSyllabus, row.week, signal, `${instruction}\nWrite ${batch} new questions.${avoid ? `\nDo not repeat or reword these existing questions:\n${avoid}` : ''}`.slice(0, 3900), { ...options, questionCount: batch })
            created = result.items.find(item => item.type === 'assessment')
          } catch (error) { if (signal.aborted) throw error; failure = error; break }
          signal.throwIfAborted()
          if (!created) { failure = new Error('A batch of questions was not completed.'); break }
          first ||= created
          passages.push(...created.content.ai?.passages || [])
          const before = questions.length
          for (const question of created.content.questions || []) {
            const key = stem(question.text)
            if (!key) continue
            if (seen.has(key)) { duplicates++; continue }
            seen.add(key); questions.push(question)
          }
          stalled = questions.length === before ? stalled + 1 : 0
        }
        const kept = questions.slice(0, target).map((question, index) => ({ ...question, id: `q${index + 1}` }))
        if (kept.length < 3) throw failure || new Error('The requested draft was not completed. Existing content was preserved.')
        const short = kept.length < target ? `Generated ${kept.length} of ${target} questions${failure ? ` before an error: ${failure.message}` : ' before the model began repeating questions'}. Review these, then add more if needed.` : ''
        const warning = [first.content.ai?.warning, unread, short].filter(Boolean).join(' ')
        setBatchProgress({ accepted: kept.length, target, duplicates })
        await saveGenerated({ ...first.content, questions: kept, totalPoints: kept.length, title: heading, ai: { ...first.content.ai, ...(short ? { requestedQuestionCount: target } : {}), passages: passages.filter(entry => kept.some(question => passageKey(question) === entry.key)), ...(warning ? { warning } : {}) } }); return
      }
      const attachments = []
      if (mode === 'file' && !files.length) throw new Error('Choose at least one original file before saving.')
      if (files.some(file => !file.size || file.size > 4_000_000)) throw new Error('Choose non-empty files up to 4 MB each.')
      if (files.length) setStatus('Uploading files…')
      for (const file of files) {
        if (!uploaded.current.has(file)) uploaded.current.set(file, await uploadTeachingFile(syllabus.id, file))
        attachments.push(uploaded.current.get(file))
      }
      let linkText = ''
      if (mode === 'link' || url.trim()) {
        // The provider link is kept as a card (Drive, Docs, Slides, Sheets, YouTube or web) and named in the text.
        const link = linkAttachment(url, heading)
        attachments.push(link)
        linkText = `\n\n[${linkProvider(link.url).open}](${link.url})`
      }
      if (type !== 'assessment' || mode === 'file') {
        if (!body.trim() && !attachments.length) throw new Error('Add content, a file or a link before saving.')
        setStatus(SAVING_DRAFT)
        await persist(prepareDraft({ title: heading, viewMode: 'document', originalAttachments: attachments.some(item => item.path), ...(type === 'assessment' ? { fileAssessment: true, submissionBin: true } : {}), readableTeaching: Boolean(body.trim()), sections: body.trim() ? [{ heading: topic.title, body: body.trim() }] : [], attachments }))
      } else {
        const manualFormat = format || 'multiple_choice'
        const questionType = writtenFormat(manualFormat) ? 'short_answer' : manualFormat
        const options = manualFormat === 'true_false' ? ['True', 'False'] : writtenFormat(manualFormat) ? [] : ['A', 'B', 'C', 'D'].map(label => ({ label, text: '' }))
        setManual({ title: heading, description: [body.trim() || context, linkText].filter(Boolean).join('\n\n'), attachments, questions: Array.from({ length: 3 }, (_, index) => ({ id: `q${index + 1}`, text: '', type: questionType, responseFormat: manualFormat, options, correctIndex: writtenFormat(manualFormat) ? undefined : 0, explanation: '', topic: topic.title })), totalPoints: 3, timeLimit: 'No time limit specified' })
      }
    } catch (failure) {
      if (!mounted.current) return
      if (generating && !allowLimited.current && !signal.aborted && ['SOURCE_REQUIRED', 'SOURCE_NOT_READY'].includes(failure?.code)) setLimited(failure.message)
      else setError(signal?.aborted ? 'Generation stopped before saving. Your form is ready to try again.' : failure.message)
    }
    finally {
      controller.current = null
      locked.current = false
      allowLimited.current = false
      if (mounted.current) { setStatus(''); setBatchProgress(null) }
    }
  }
  const submitLabel = pendingDraft ? 'Retry save' : mode === 'generate' ? 'Generate draft' : type === 'assessment' ? mode === 'file' ? 'Save assessment draft' : 'Write assessment questions' : 'Save material draft'
  const busyLabel = status.startsWith('Generating and checking') ? 'Generating questions…' : status
  return <PageModal title={type === 'assessment' ? 'Add assessment' : 'Add teaching material'} subtitle={`Week ${week} · ${topic.title}`} closeLabel="Close content form" closeDisabled={busy && !canStop} onClose={() => requestDismiss()}>
    {manual ? <>
      {error && <p role="alert">{error}</p>}<AssessmentEditor content={manual} topics={topic.contents} onBack={() => requestDismiss(() => setManual(null))} onSave={async questions => {
        if (locked.current) throw new Error('This draft is already saving.')
        locked.current = true
        setError('')
        setStatus(SAVING_DRAFT)
        try { await persist(prepareDraft({ ...manual, questions, totalPoints: questions.length })) }
        catch (failure) { setError(failure.message); throw failure }
        finally { locked.current = false; if (mounted.current) setStatus('') }
      }} />
    </> : <form className="instructor-course-form" onSubmit={save} aria-label={type === 'assessment' ? overall ? 'Add overall assessment' : 'Add topic assessment' : 'Add teaching material'}>
    <h2>{type === 'assessment' ? overall ? 'Overall topic assessment' : 'Add assessment' : 'Add teaching material'}</h2>
    <p className="text-sm text-muted">{context || 'Use this topic and the approved syllabus as your context.'}</p>
    {type === 'assessment' && <fieldset className="assessment-material-selection">
      <legend>Teaching materials covered</legend>
      {!afterId && <label>Coverage<select className="form-input" value={coverageMode} disabled={inputsLocked} onChange={event => setCoverageMode(event.target.value)}>
        <option value="selected">Selected materials</option>
        <option value="overall">All topic materials (overall assessment)</option>
      </select></label>}
      {coverageMode === 'selected' ? materials.map(item => <label key={item.id} className="instructor-check">
        <input type="checkbox" checked={selectedIds.has(item.id)} disabled={inputsLocked} onChange={event => {
          const checked = event.target.checked
          setSelectedIds(previous => { const next = new Set(previous); if (checked) next.add(item.id); else next.delete(item.id); return next })
        }} /> {item.content.title || item.title}
      </label>) : <p>{assessmentMaterials.map(item => item.content.title || item.title).join(', ') || 'No teaching materials yet'}</p>}
    </fieldset>}
    {type === 'assessment' && mode === 'generate' && <p className="text-sm text-muted">AI uses readable text and uploaded files from these teaching materials to draft the questions and answers.</p>}
    {type === 'assessment' && mode === 'generate' && <label>Number of questions<input className="form-input" type="number" min={3} max={200} step={1} required value={questionTotal} disabled={inputsLocked} onChange={event => setQuestionTotal(event.target.value)} /><small className="text-muted">Questions are checked in batches of up to 10. If a later batch fails, an eligible partial set is saved as a draft for review.</small></label>}
    <label>Title<input className="form-input" maxLength={240} value={title} disabled={inputsLocked} placeholder={topic.title} onChange={event => setTitle(event.target.value)} /></label>
    {<label>Add as<select aria-label="Add as" className="form-input" value={mode} disabled={inputsLocked} onChange={event => setMode(event.target.value)}>{type === 'assessment' ? <><option value="manual">Write assessment questions</option><option value="file">Upload assessment files</option></> : <><option value="document">Write teaching content</option><option value="file">Upload files</option><option value="link">Add a link</option></>}<option value="generate">Generate content with AI</option></select></label>}
    {type === 'assessment' && mode !== 'file' && <label>Assessment type<select aria-label="Assessment type" className="form-input" value={format} disabled={inputsLocked} onChange={event => setFormat(event.target.value)}><option value="">{mode === 'generate' ? 'Choose automatically from the teaching content' : 'Multiple choice (default)'}</option>{ASSESSMENT_FORMATS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>}
    <label>{mode === 'generate' ? 'Generation instructions' : type === 'assessment' ? 'Assessment instructions' : 'Teaching content'}<textarea className="form-input" maxLength={mode === 'generate' ? 3500 : 16000} value={body} disabled={inputsLocked} onChange={event => setBody(event.target.value)} placeholder={context} /></label>
    {type === 'material' && <label className="instructor-check"><input type="checkbox" checked={advancedReading} disabled={inputsLocked} onChange={event => setAdvancedReading(event.target.checked)}/> Advanced reading (students can take a mock quiz from it)</label>}
    {type === 'assessment' && <label className="instructor-check"><input type="checkbox" checked={submissionBin || files.length > 0 || mode === 'file'} disabled={inputsLocked || files.length > 0 || mode === 'file'} onChange={event => setSubmissionBin(event.target.checked)}/> Include a submission bin</label>}
    {mode !== 'generate' && <><label><Paperclip size={14} />{type === 'assessment' ? mode === 'file' ? 'Assessment files (required)' : 'Assessment files (optional)' : 'Teaching files'}<input type="file" multiple disabled={busy} onChange={event => {
      const picked = [...event.target.files]
      event.target.value = ''
      setFiles(previous => [...previous, ...picked])
    }} /><small>Up to 4 MB per file.</small></label>{files.length > 0 && <ul className="topic-work-files">{files.map((file, index) => <li key={index}><span>{file.name}</span><button type="button" className="btn btn-ghost btn-sm" disabled={busy} aria-label={'Remove ' + file.name} onClick={() => setFiles(previous => previous.filter((_, position) => position !== index))}>Remove</button></li>)}</ul>}{(mode === 'link' || type !== 'material') && <label><LinkIcon size={14} />Resource link<input className="form-input" type="url" value={url} disabled={busy} onChange={event => setUrl(event.target.value)} placeholder="https://" /></label>}</>}
    {mode === 'link' && <p className="text-sm text-muted">The link is available to students. Add its readable teaching text above or upload the matching source copy to use its contents in assessment generation.</p>}
    {limited && !busy && <div className="reader-notice" role="alert" aria-label="Not enough source context">
      <p><strong>Not enough source context for {topic.title}.</strong> {limited}</p>
      <p className="text-sm text-muted">Attach or read a course reference that covers this topic, or generate from the syllabus outline and the context available. That draft is marked as having limited sources and stays unpublished until you review it.</p>
      <div className="instructor-topic-actions"><button type="button" className="btn btn-secondary" onClick={() => requestDismiss(onAttachSources || onClose)}>Attach more sources</button><button type="button" className="btn btn-primary" onClick={() => { if (locked.current) return; allowLimited.current = true; void save({ preventDefault() {} }) }}>Generate from what is available</button></div>
    </div>}
    {error && <p className="reader-notice" role="alert">{error}</p>}
    {pendingDraft && !busy && <p role="status">The generated draft is still in this form. Select Retry save to save it without generating again.</p>}
    {busy && <LoadingStatus label={status} />}
    {batchProgress && <>
      <LoadingProgress label={`${batchProgress.accepted} of ${batchProgress.target} questions validated`} value={batchProgress.accepted} max={batchProgress.target} />
      {batchProgress.duplicates > 0 && <small className="text-muted">{batchProgress.duplicates} duplicate questions skipped</small>}
    </>}
    <div className="instructor-topic-actions">
      <button type="button" className="btn btn-secondary" disabled={busy && !canStop} onClick={() => canStop ? stop() : requestDismiss()}>{canStop ? 'Stop generation' : 'Cancel'}</button>
      <button type="submit" className={`btn btn-primary${mode === 'generate' ? ' topic-generate-button' : ''}`} disabled={busy} aria-busy={busy}>
        {busy ? <Spinner size={15} /> : mode === 'generate' && !pendingDraft && <Sparkles size={15} aria-hidden="true" />}
        {busy ? busyLabel : submitLabel}
      </button>
    </div>
  </form>}
  {dismiss && <ModalLayer onDismiss={() => setDismiss(null)}>
    <section className="modal-content" role="dialog" aria-modal="true" aria-label={canStop ? 'Stop generation and close?' : 'Discard unsaved work?'}>
      <h2>{canStop ? 'Stop generation and close?' : 'Discard unsaved work?'}</h2>
      <p>{canStop ? 'Stopping now discards the form and any content generated so far.' : pendingDraft ? 'Leaving this form discards the draft held for retry.' : 'Leaving this form discards the work you entered here.'}</p>
      <div className="instructor-topic-actions">
        <button type="button" className="btn btn-secondary" onClick={() => setDismiss(null)}>Keep working</button>
        <button type="button" className="btn btn-danger" onClick={() => { if (canStop) stop(); setDismiss(null); dismiss.leave() }}>{canStop ? 'Stop and close' : 'Discard changes'}</button>
      </div>
    </section>
  </ModalLayer>}
  </PageModal>
}
