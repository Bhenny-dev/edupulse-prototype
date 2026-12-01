import { LoadingStatus, Spinner } from '../ui/LoadingFeedback'
import { Fragment, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { CalendarClock, ClipboardCheck, FileText, Megaphone, Pencil, Plus, Trash2, X } from 'lucide-react'
import ModalLayer from '../ui/ModalLayer'
import PageModal from '../ui/PageModal'
import CoursewareActions from '../courseware/CoursewareActions'
import DocumentViewer from '../courseware/DocumentViewer'
import DeliveredAssessment from './DeliveredAssessment'
import TopicWorkPanel from './TopicWorkPanel'
import { useAuth } from '../../context/AuthContext'
import { useAcademicRecords } from '../../context/AcademicContext'
import { useWorkspace, useWorkspaceViewState } from '../../context/WorkspaceContext'
import { isOutlineExam } from '../../utils/outlineSections'
import { sameCourseCode, weekTopics } from '../../utils/instructorCourses'
import { sameTerm } from '../../utils/classroom'
import { deliveryTimeLabel } from '../../utils/blockDelivery'
import ClassCodesCard from './ClassCodes'
import { classUpcoming } from './classWork'
import { classStreamWeekOrder } from '../../utils/classStreamOrder'
import { percent } from '../academic/academicData'
import { streamParticipation } from '../../utils/streamParticipation'
import { recordsNow } from '../academic/studentProgress'
import { LinkCard, LinkForm } from './LinkAttachments'
import { assessmentTitle } from '../../data/assessmentFormats'
import './classroom.css'

const when = value => new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
export const classAnnouncements = (data, course) => (data.announcements || []).filter(post => sameCourseCode(post.course_code, course.code) && sameTerm(post, course) && (!post.block || course.blocks.includes(post.block))).sort((a, b) => b.created_at.localeCompare(a.created_at))
const blank = { title: '', body: '', block: '', week: '', topic_id: '', placement: 'within', attachments: [] }
const topicsFor = row => row && !isOutlineExam(row) ? weekTopics(row) : []
const itemKind = item => item.type === 'assessment' ? 'Assessment' : item.content?.submissionOnly ? 'Submission bin' : 'Teaching material'

function Composer({ course, rows, draft, setDraft, authorName, onCancel, onSaved }) {
  const records = useAcademicRecords()
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  const topics = topicsFor(rows.find(row => row.week === Number(draft.week)))
  const topicId = topics.some(topic => topic.id === draft.topic_id) ? draft.topic_id : ''
  const set = (key, value) => { setDraft(previous => ({ ...previous, [key]: value, ...(key === 'week' ? { topic_id: '' } : {}) })); setError('') }
  const save = async event => {
    event.preventDefault()
    if (busy) return
    setBusy(true); setError('')
    try {
      const placement = draft.week ? { week: Number(draft.week), placement: draft.placement || 'within', ...(topicId ? { topic_id: topicId } : {}) } : {}
      await records.command({ operation: 'announcement', command: { action: 'save', ...(draft.id ? { id: draft.id } : {}), course_code: course.code, academic_year: course.academicYear, semester: course.semester, ...(draft.block ? { block: draft.block } : {}), ...placement, title: draft.title.trim(), body: draft.body.trim(), attachments: draft.attachments.map(({ url, title, provider }) => ({ url, title, provider })) } })
      onSaved(draft.id ? 'Announcement updated.' : 'Announcement posted.')
    } catch (failure) { setError(failure.message); setBusy(false) }
  }
  const label = draft.id ? 'Edit announcement' : 'New announcement'
  const selectedTopic = topics.find(topic => topic.id === topicId)
  const positionLabel = !draft.week ? 'At the top of the class Stream' : `${draft.placement === 'before' ? 'Before' : 'In'} ${selectedTopic ? `${selectedTopic.title}, Week ${draft.week}` : `Week ${draft.week}`}`
  return <section className="class-announcement-editor" aria-label={label}>
    <div className="class-announcement-editor-heading"><h3>{label}</h3><button type="button" className="btn btn-ghost btn-sm" aria-label="Close announcement editor" disabled={busy} onClick={onCancel}><X size={18} aria-hidden="true" /></button></div>
    <p className="class-announcement-position"><strong>Display position</strong><span>{positionLabel}</span></p>
    <article className="class-post class-announcement-preview" aria-label="Announcement preview">
      <header className="class-post-header"><span className="class-avatar" aria-hidden="true"><Megaphone size={16} /></span><div><h3>{draft.title || 'Announcement preview'}</h3><span className="text-sm text-muted">{authorName} · Preview</span></div></header>
      <div className="class-post-meta"><span className="class-chip">{draft.block ? `Block ${draft.block}` : 'All block sections'}</span>{draft.week && <span className="class-chip">{draft.placement === 'before' ? 'Before ' : ''}{selectedTopic ? `${selectedTopic.title} · Week ${draft.week}` : `Week ${draft.week}`}</span>}</div>
      <p className="class-post-body">{draft.body || 'Your announcement will appear here after posting.'}</p>
    </article>
    <form className="class-composer" onSubmit={save} aria-label={label}>
    <div className="form-row">
      {course.blocks.length !== 1 && <label className="form-label">For<select className="form-input" value={draft.block} disabled={busy} onChange={event => set('block', event.target.value)}><option value="">All block sections</option>{course.blocks.map(block => <option key={block} value={block}>Block {block}</option>)}</select></label>}
      <label className="form-label">Week<select className="form-input" value={draft.week} disabled={busy} onChange={event => set('week', event.target.value)}><option value="">Class announcement</option>{rows.map(row => <option key={row.week} value={row.week}>Week {row.week}</option>)}{draft.week && !rows.some(row => row.week === Number(draft.week)) && <option value={draft.week}>Week {draft.week}</option>}</select></label>
      {draft.week && <>
        {topics.length > 0 && <label className="form-label">Topic<select className="form-input" value={topicId} disabled={busy} onChange={event => set('topic_id', event.target.value)}><option value="">Whole week</option>{topics.map(topic => <option key={topic.id} value={topic.id}>{topic.title}</option>)}</select></label>}
        <label className="form-label">Placement<select className="form-input" value={draft.placement || 'within'} disabled={busy} onChange={event => set('placement', event.target.value)}><option value="within">Inside {topicId ? 'the topic' : 'the week'}</option><option value="before">Before {topicId ? 'the topic' : 'the week'}</option></select></label>
      </>}
    </div>
    <label className="form-label">Title<input className="form-input" value={draft.title} maxLength={200} required disabled={busy} autoFocus onChange={event => set('title', event.target.value)} /></label>
    <label className="form-label">Announcement<textarea className="form-input" value={draft.body} maxLength={5000} disabled={busy} placeholder="Announce something to your class" onChange={event => set('body', event.target.value)} /></label>
    {draft.attachments.length > 0 && <div className="class-links">{draft.attachments.map((link, index) => <LinkCard key={link.url + index} link={link} embed={false} onRemove={busy ? undefined : () => set('attachments', draft.attachments.filter((_, other) => other !== index))} />)}</div>}
    {draft.attachments.length < 10 && <LinkForm disabled={busy} label="Add link" onAdd={link => set('attachments', [...draft.attachments, link])} />}
    {error && <p role="alert">{error}</p>}
    <div className="class-composer-actions"><button type="button" className="btn btn-ghost" disabled={busy} onClick={onCancel}>Cancel</button><button aria-busy={Boolean(busy)} className="btn btn-primary" disabled={busy || !draft.title.trim()}>{Boolean(busy) && <Spinner />}{busy ? 'Saving...' : draft.id ? 'Save changes' : 'Post'}</button></div>
    </form>
  </section>
}

function Upcoming({ course, syllabus, data }) {
  const workspace = useWorkspace(), [now] = useState(() => Date.now())
  const items = classUpcoming({ content: workspace.content, data, course, syllabus, now }).slice(0, 4)
  return <section className="card" aria-label="Upcoming">
    <div className="card-header"><h2><CalendarClock size={16} aria-hidden="true" /> Upcoming</h2></div>
    <div className="card-body">{items.length ? items.map(item => <p key={item.key} className="text-sm"><strong>{when(item.at)}</strong><br />{item.text}</p>) : <p className="text-sm text-muted">No saved openings or due dates soon. Blocks without saved dates follow their class schedule (Block section).</p>}</div>
  </section>
}

/** Saved class publications and announcements, with the latest opened teaching week first. */
export default function ClassStream({ course, syllabus, plan, data, readOnly = false, highlight, onOpenIntake, authoring }) {
  const { user } = useAuth(), records = useAcademicRecords(), heading = useId()
  const scope = `class:${course.id}:${course.block}`
  const posts = useMemo(() => classAnnouncements(data, course), [data, course])
  const { rows, weeks: plannedWeeks, hasDeliveries } = plan
  const [composer, setComposer] = useWorkspaceViewState(`${scope}:stream-composer`, null)
  const [menu, setMenu] = useWorkspaceViewState(`${scope}:stream-menu`, null)
  const [itemMenu, setItemMenu] = useWorkspaceViewState(`${scope}:stream-item-menu`, null)
  const [removeId, setRemoveId] = useWorkspaceViewState(`${scope}:stream-delete`, null)
  const [readerId, setReaderId] = useWorkspaceViewState(`course:stream-${course.id}:${course.block}:reader`, null)
  const [topicKey, setTopicKey] = useWorkspaceViewState(`${scope}:stream-topic-reader`, null)
  const [draft, setDraft] = useState(blank)
  const draftTarget = useRef(null)
  const position = /^new:(\d{1,2}):(.*)$/.exec(composer || '')
  const row = position && rows.find(row => row.week === Number(position[1]))
  const editingPost = !position && composer && composer !== 'new' ? posts.find(post => post.id === composer) : null
  const editing = !readOnly && (composer === 'new' ? draft : position
    ? row && (!position[2] || topicsFor(row).some(topic => topic.id === position[2])) && { week: row.week, topic_id: position[2] }
    : editingPost)
  const editingExisting = Boolean(editingPost && editing)
  const draftRow = rows.find(item => item.week === Number(draft.week))
  const draftTopicId = topicsFor(draftRow).some(topic => topic.id === draft.topic_id) ? draft.topic_id : ''
  const weeks = classStreamWeekOrder({
    weeks: plannedWeeks,
    posts: editing && draft.week ? [...posts, { week: Number(draft.week) }] : posts,
    data, course, syllabus, now: recordsNow(data),
  })
  const current = records.projectionCurrent
  const progress = useMemo(() => streamParticipation(data, course.block), [data, course.block])
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('')
  const readPublication = current && plannedWeeks.flatMap(week => week.entries).find(item => item.publication?.id === readerId && item.publication.content)?.publication
  const removing = !readOnly && posts.find(post => post.id === removeId)
  const draftForTarget = useCallback(target => {
    if (target === 'new') return { ...blank, block: course.block || '' }
    const targetPosition = /^new:(\d{1,2}):(.*)$/.exec(target || '')
    if (targetPosition) return { ...blank, block: course.block || '', week: targetPosition[1], topic_id: targetPosition[2] }
    const post = posts.find(item => item.id === target)
    return post ? { ...blank, ...post, block: post.block || '', week: post.week ? String(post.week) : '', attachments: post.attachments || [] } : null
  }, [course.block, posts])
  const renderComposer = () => editing && <Composer key={composer} course={course} rows={rows} draft={draft} setDraft={setDraft} authorName={user?.name}
    onCancel={() => setComposer(null)} onSaved={message => { setComposer(null); setNotice(message) }} />
  const streamPosts = editingExisting ? posts.filter(post => post.id !== composer) : posts
  useEffect(() => {
    if (draftTarget.current === composer) return
    if (!composer) {
      draftTarget.current = null
      setDraft(blank)
      return
    }
    const initial = draftForTarget(composer)
    if (initial) {
      draftTarget.current = composer
      setDraft(initial)
    }
  }, [composer, draftForTarget])
  useEffect(() => {
    if (highlight) document.getElementById(`announcement-${highlight}`)?.focus()
  }, [highlight, posts.length])
  const remove = async () => {
    setBusy(true); setError('')
    try { await records.command({ operation: 'announcement', command: { action: 'delete', id: removing.id } }); setRemoveId(null); setNotice('Announcement deleted.') }
    catch (failure) { setError(failure.message) } finally { setBusy(false) }
  }
  const ready = syllabus && ['active', 'approved_uploaded'].includes(syllabus.status) && !syllabus.suspended
  const compose = target => {
    const initial = draftForTarget(target)
    if (initial) { draftTarget.current = target; setDraft(initial) }
    setComposer(target); setNotice('')
  }
  const announce = (weekRow, topic) => !readOnly && weekRow && <button type="button" className="btn btn-ghost btn-sm" aria-label={topic ? `Announce for ${topic.title}, Week ${weekRow.week}` : `Announce for Week ${weekRow.week}`} onClick={() => compose(`new:${weekRow.week}:${topic?.id || ''}`)}><Megaphone size={14} aria-hidden="true" />Announce</button>
  const renderPost = (post, topic) => <article key={post.id} tabIndex={-1} id={`announcement-${post.id}`} className={`class-post${highlight === post.id ? ' is-highlighted' : ''}`} aria-labelledby={`${heading}-${post.id}`}>
    <header className="class-post-header"><span className="class-avatar" aria-hidden="true"><Megaphone size={16} /></span><div><h3 id={`${heading}-${post.id}`}>{post.title}</h3><span className="text-sm text-muted">{user?.name} · {when(post.created_at)}{post.updated_at !== post.created_at ? ' (edited)' : ''}</span></div>
      {!readOnly && <CoursewareActions label={`Actions for announcement ${post.title}`} open={menu === post.id} onOpenChange={value => setMenu((typeof value === 'function' ? value(menu === post.id) : value) ? post.id : null)} actions={[{ label: 'Edit', icon: Pencil, onSelect: () => compose(post.id) }, { label: 'Delete', icon: Trash2, onSelect: () => { setRemoveId(post.id); setError('') } }]} />}</header>
    <div className="class-post-meta"><span className="class-chip">{post.block ? `Block ${post.block}` : 'All block sections'}</span>{post.week && <span className="class-chip">{post.placement === 'before' ? 'Before ' : ''}{topic ? `${topic.title} · Week ${post.week}` : `Week ${post.week}`}</span>}</div>
    {post.body && <p className="class-post-body">{post.body}</p>}
    {post.attachments?.length > 0 && <div className="class-links">{post.attachments.map((link, index) => <LinkCard key={link.url + index} link={link} />)}</div>}
  </article>
  const visibleEntry = entry => current && entry.publication || !readOnly && entry.saved && entry.saved.status !== 'published'
  const isAssessment = entry => entry.type === 'assessment' || Boolean(entry.content?.submissionOnly)
  const openedTopic = plannedWeeks.flatMap(({ week, groups }) => groups.map(group => ({ ...group, week })))
    .find(({ week, topic }) => topicKey === `${week}:${topic.id}`)
  const openingFor = item => item.delivery_mode === 'block_schedule'
    ? data.deliverySchedules?.find(schedule => schedule.course_id === item.course_id && schedule.block_section === course.block)?.windows.find(window => window.week === item.week)?.opens_at || item.delivery_open_at
    : item.release_at
  const topicProgress = (entries, assessment) => {
    const counts = current ? entries.filter(entry => isAssessment(entry) === assessment && entry.publication && !entry.content?.submissionOnly)
      .map(({ publication }) => progress(publication, openingFor(publication))).filter(Boolean) : []
    return counts.reduce((sum, item) => ({ completed: sum.completed + item.completed, expected: sum.expected + item.expected }), { completed: 0, expected: 0 })
  }
  const renderItem = (entry, topic, topicItems = []) => {
    if (!visibleEntry(entry)) return null
    const publication = current ? entry.publication : null
    const item = publication || entry.saved
    const title = publication?.title || item.content.title
    const assessment = isAssessment(item)
    const opens = publication && openingFor(publication)
    const stats = publication && progress(publication, opens)
    const rate = stats ? percent(stats.completed, stats.expected) : null
    const actions = !readOnly && authoring ? authoring.itemActions(entry, topic) : []
    const coverage = (item.content?.coverage?.materialIds || []).map(id => topicItems.find(candidate => candidate.id === id)?.content?.title).filter(Boolean)
    const draftLabel = { draft: 'Draft', checked: 'Checked', hidden: 'Hidden' }[item.status]
    return <article key={entry.id} className="class-stream-item" data-kind={assessment ? 'assessment' : 'material'}>
      {assessment ? <ClipboardCheck size={18} aria-hidden="true" /> : <FileText size={18} aria-hidden="true" />}
      <div className="class-stream-item-copy">{assessment
        ? <><h4>{item.content?.fileAssessment ? 'Uploaded assessment' : item.content?.submissionOnly ? 'Submission assessment' : assessmentTitle(item.content?.questions)}</h4><p className="class-stream-item-title">{title}</p></>
        : <><p className="text-sm text-muted">{itemKind(item)}</p><h4 className="class-stream-item-title">{title}</h4></>}
        {publication && (opens || publication.delivery_mode === 'block_schedule') && <p className="text-sm text-muted">{opens ? `Opens ${deliveryTimeLabel(opens)}` : 'Awaiting this block?s schedule'}</p>}
        {assessment && (item.content?.overallAssessment || coverage.length > 0) && <p className="text-sm text-muted">{item.content?.overallAssessment ? 'Overall assessment' : coverage.join(', ')}</p>}
        {!publication && draftLabel && <p className="text-sm text-muted">{draftLabel}</p>}
      </div>
      {publication && !publication.content?.submissionOnly && <div className="class-stream-progress">
        {rate === null ? <span className="text-sm text-muted">{stats ? 'No enrolled students' : 'Progress available after opening'}</span> : <>
          <span className="text-sm">{stats.completed}/{stats.expected} {assessment ? 'submitted' : 'opened'}</span>
          <progress aria-label={`${assessment ? 'Assessment submissions' : 'Material access'} for ${title}`} value={stats.completed} max={stats.expected} />
        </>}
      </div>}
      <div className="class-stream-item-actions">
        {item.content && <button type="button" className="btn btn-secondary btn-sm" aria-label={`Open ${title}`} onClick={() => publication ? setReaderId(publication.id) : authoring?.openDraft(entry.id)}>Open</button>}
        {actions.length > 0 && <CoursewareActions label={`Actions for ${title}`} actions={actions} open={itemMenu === entry.id} onOpenChange={value => setItemMenu((typeof value === 'function' ? value(itemMenu === entry.id) : value) ? entry.id : null)} />}
      </div>
    </article>
  }
  return <div className="class-stream">
    <aside className="class-aside">
      <ClassCodesCard course={course} codes={data.classCodes} readOnly={readOnly} />
      <Upcoming course={course} syllabus={syllabus} data={data} />
    </aside>
    <div className="class-feed">
      {!ready && !readOnly && <section className="class-post" aria-label="Next step"><h3>Add the approved syllabus</h3><div className="class-composer-actions"><button className="btn btn-primary btn-sm" onClick={onOpenIntake}>Upload approved syllabus</button></div></section>}
      {notice && <p role="status">{notice}</p>}
      {data.classroomError && <p role="status" className="connected-pulse-warning">{data.classroomError}</p>}
      {!readOnly && !(editing && !draft.week) && <button type="button" className="class-composer-open" onClick={() => compose('new')}><span className="class-avatar" aria-hidden="true">{user?.name?.charAt(0)}</span><span>Announce something to your class</span></button>}
      {editing && !draft.week && renderComposer()}
      {streamPosts.filter(post => !post.week).map(post => renderPost(post))}
      {!current && (records.error || !records.online || !records.loading
        ? <p className="text-sm">The latest delivery could not be verified. <button type="button" className="btn btn-secondary btn-sm" onClick={() => void records.load(true)} disabled={!records.online || records.loading}>Retry</button></p>
        : <LoadingStatus label="Updating delivered course content..." />)}
      {authoring && <div className="class-section-tools"><button type="button" className="btn btn-secondary btn-sm" onClick={() => authoring.showPlan()}>Manage teaching plan</button></div>}
      {current && !hasDeliveries && <p className="text-sm text-muted">No teaching materials or assessments have been delivered for this class yet.</p>}
      {weeks.map(week => {
        const { row, groups = [], other = [] } = plannedWeeks.find(plan => plan.week === week) || {}
        const topicIds = new Set(groups.map(group => group.topic.id))
        const weekly = streamPosts.filter(post => post.week === week)
        const weekPosts = weekly.filter(post => !topicIds.has(post.topic_id))
        return <div key={week} className="class-stream-group">
          {weekPosts.filter(post => post.placement === 'before').map(post => renderPost(post))}
          {editing && Number(draft.week) === week && !draftTopicId && draft.placement === 'before' && renderComposer()}
          <section className="class-stream-week" aria-label={`Week ${week}`}>
            <header className="class-stream-heading">
              <div>
                <h2>{groups.length === 1 ? groups[0].topic.title : row && isOutlineExam(row) ? 'Examination' : `Week ${week}`}</h2>
                {(groups.length === 1 || (row && isOutlineExam(row))) && <p className="text-sm text-muted">Week {week}</p>}
              </div>
              {announce(row)}
            </header>
            {weekPosts.filter(post => post.placement !== 'before').map(post => renderPost(post))}
            {editing && Number(draft.week) === week && !draftTopicId && draft.placement !== 'before' && renderComposer()}
            {groups.map(({ topic, entries }) => {
              const topicPosts = weekly.filter(post => post.topic_id === topic.id)
              if (readOnly && !entries.some(visibleEntry) && !topicPosts.length) return null
              const key = `${week}:${topic.id}`
              return <Fragment key={topic.id}>
                {topicPosts.filter(post => post.placement === 'before').map(post => renderPost(post, topic))}
                {editing && Number(draft.week) === week && draftTopicId === topic.id && draft.placement === 'before' && renderComposer()}
                <section className="class-stream-topic" aria-label={topic.title}>
                  <div className="stream-topic-summary">
                    <div>{groups.length > 1 && <h3>{topic.title}</h3>}{announce(row, topic)}</div>
                    <TopicProgress title="Teaching materials" stats={topicProgress(entries, false)} action="opened" />
                    <TopicProgress title="Assessments" stats={topicProgress(entries, true)} action="submitted" />
                    <button type="button" className="btn btn-secondary btn-sm" aria-label={`Open topic ${topic.title}, Week ${week}`} onClick={() => setTopicKey(key)}>Open</button>
                  </div>
                  {topicPosts.filter(post => post.placement !== 'before').map(post => renderPost(post, topic))}
                  {editing && Number(draft.week) === week && draftTopicId === topic.id && draft.placement !== 'before' && renderComposer()}
                </section>
              </Fragment>
            })}
            {other.some(visibleEntry) && <details className="class-stream-topic"><summary>Other course content</summary>{other.map(entry => renderItem(entry))}</details>}
          </section>
        </div>
      })}
    </div>
    {openedTopic && <TopicReader key={topicKey} scope={scope} group={openedTopic}
      onClose={() => { setTopicKey(null); setItemMenu(null) }} authoring={readOnly ? null : authoring}
      items={openedTopic.entries.filter(visibleEntry)} isAssessment={isAssessment} renderItem={renderItem} />}
    {readPublication && <PageModal title={readPublication.type==='assessment'&&!readPublication.content.fileAssessment?assessmentTitle(readPublication.content.questions):readPublication.title}
      label={readPublication.title} subtitle={`Week ${readPublication.week} · ${readPublication.type==='assessment'?readPublication.title:itemKind(readPublication)}`}
      closeLabel="Close delivered content" onClose={() => setReaderId(null)} bodyClassName="reader-page-body" className={readPublication.type==='assessment'?'student-assessment-reader':''}>
      {user?.authenticated && !user.supportSubject && <TopicWorkPanel publication={readPublication} teacher readOnly={readOnly}/>}
      {readPublication.type === 'assessment' && !readPublication.content.fileAssessment ? <DeliveredAssessment key={readPublication.id + ":" + readPublication.source_version} publication={readPublication} course={course} data={data} readOnly={readOnly} /> : <DocumentViewer key={readPublication.id} content={{ ...readPublication.content, title: readPublication.title }} embedded readOnly />}
    </PageModal>}
    {removing && <ModalLayer onDismiss={() => { if (!busy) setRemoveId(null) }}><section className="modal-content class-dialog" role="dialog" aria-modal="true" aria-label="Delete announcement">
      <div className="modal-header"><h2>Delete announcement</h2><button type="button" className="modal-close" aria-label="Close" disabled={busy} onClick={() => setRemoveId(null)}><X size={20} aria-hidden="true" /></button></div>
      <p>Delete "{removing.title}"? Students no longer see it. This cannot be undone.</p>{error && <p role="alert">{error}</p>}
      <div className="modal-actions"><button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setRemoveId(null)}>Cancel</button><button aria-busy={Boolean(busy)} type="button" className="btn btn-primary" disabled={busy} onClick={() => void remove()}>{Boolean(busy) && <Spinner />}{busy ? 'Deleting...' : 'Delete'}</button></div>
    </section></ModalLayer>}
  </div>
}


function TopicProgress({ title, stats, action }) {
  return <div className="stream-topic-progress">
    <strong>{title}</strong>
    {stats.expected ? <>
      <span className="text-sm text-muted">{stats.completed}/{stats.expected} {action}</span>
      <progress aria-label={`${title} ${action}`} value={stats.completed} max={stats.expected} />
    </> : <span className="text-sm text-muted">No participation recorded yet</span>}
  </div>
}

function TopicReader({ scope, group, items, isAssessment, authoring, renderItem, onClose }) {
  const { topic, week } = group
  const [tab, setTab] = useWorkspaceViewState(`${scope}:topic-tab:${week}:${topic.id}`, 'materials')
  const assessments = tab === 'assessments'
  const materials = items.filter(item => !isAssessment(item) && item.saved?.status !== 'hidden')
  const visible = items.filter(item => isAssessment(item) === assessments)
  return <PageModal title={topic.title} subtitle={`Week ${week}`} closeLabel="Close topic" onClose={onClose}>
    <nav className="tabs" aria-label="Topic sections">
      {[['materials', 'Teaching materials'], ['assessments', 'Assessments']].map(([id, title]) =>
        <button type="button" key={id} className={`tab ${tab === id ? 'active' : ''}`} aria-pressed={tab === id} onClick={() => setTab(id)}>{title}</button>)}
    </nav>
    {authoring && <div className="class-section-tools stream-topic-actions">
      {!assessments ? <button type="button" className="btn btn-primary btn-sm" onClick={() => authoring.addMaterial(week, topic)}><Plus size={14} aria-hidden="true" />Add teaching material</button> : <>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => authoring.addAssessment(week, topic)}>Add assessment</button>
        {materials.some(item => item.saved) && <label className="form-label">Per teaching material<select className="form-input" value="" onChange={event => {
          if (event.target.value) authoring.addAssessment(week, topic, event.target.value)
        }}><option value="">Choose a teaching material</option>{materials.filter(item => item.saved).map(item => <option key={item.id} value={item.id}>{item.content.title || item.title}</option>)}</select></label>}
        {materials.length > 0 && !group.entries.some(item => item.content?.overallAssessment && item.saved?.status !== 'hidden') &&
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => authoring.addAssessment(week, topic, undefined, true)}>Add overall assessment</button>}
      </>}
    </div>}
    {visible.length ? visible.map(entry => renderItem(entry, topic, group.entries)) : <p className="text-muted">{assessments ? 'No assessments in this topic yet.' : 'No teaching materials in this topic yet.'}</p>}
  </PageModal>
}
