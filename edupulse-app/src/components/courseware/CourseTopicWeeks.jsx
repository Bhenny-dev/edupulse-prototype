import { Spinner, LoadingStatus } from '../ui/LoadingFeedback'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { GripVertical, ArrowUp, ArrowDown, Plus, Eye, Check, ClipboardCheck, Files, ChevronDown, Lock, ChevronsDownUp, ChevronsUpDown, Megaphone, Pencil, Sparkles, Trash2 } from 'lucide-react'
import { useWorkspace, useWorkspaceViewState } from '../../context/WorkspaceContext'
import { useAI } from '../../context/AIContext'
import { useAcademicRecords } from '../../context/AcademicContext'
import { jsonValue } from '../../utils/jsonValue'
import TopicWorkPanel from '../classroom/TopicWorkPanel'
import DeliveredAssessment from '../classroom/DeliveredAssessment'
import { useAuth } from '../../context/AuthContext'
import AssessmentTrial from './AssessmentTrial'
import { aggregateSections, isOutlineExam, weekSections } from '../../utils/outlineSections'
import { weekTopics, topicEntries, topicProgress, moveTeachingWeek, assessmentCoverage, isTeachingMaterial } from '../../utils/instructorCourses'
import { materialWorkGroups } from '../../utils/teachingCoverage'
import ModalLayer from '../ui/ModalLayer'
import PageModal from '../ui/PageModal'
import { uploadTeachingFile } from '../../utils/teachingFiles'
import DocumentViewer from './DocumentViewer'
import AssessmentEditor from './AssessmentEditor'
import SyllabusSources from './SyllabusSources'
import { showReferences } from './useReferenceReading'
import DeliverySettings from './DeliverySettings'
import TopicContentForm from './TopicContentForm'
import TeachingWeekEditor from './TeachingWeekEditor'
import GenerateDrafts from './GenerateDrafts'
import DraftingReason from './DraftingReason'
import { sourceCount } from '../../lib/rag/draftPassages'
import { draftingReason, NEEDS_MATERIAL } from '../../utils/draftingReason'
import { assertOpenWeeks, finishedMessage, finishedReason, NO_FINISHED_WEEKS } from '../../utils/finishedWeeks'
import { topicGaps } from '../../utils/topicGeneration'
import ReadOnlyAssessment from './ReadOnlyAssessment'
import PresentationViewer from './PresentationViewer'
import { termCalendar, weekMeetings, weekDeliveries, deliveryLine } from '../../utils/blockCalendar'
import { pulse as pulseBus } from '../pulse/pulseBus'

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`
const weekCounts = (items, posts) => [plural(items.filter(item => item.type !== 'assessment' && !item.content.submissionOnly).length, 'teaching material'), items.some(item => item.content.submissionOnly) ? plural(items.filter(item => item.content.submissionOnly).length, 'submission bin') : '', plural(items.filter(item => item.type === 'assessment').length, 'assessment'), posts.length ? plural(posts.length, 'announcement') : ''].filter(Boolean).join(' · ')

function ProgressPills({ data, entries }) {
  const { activityCurrent, classError } = useAcademicRecords()
  if (!activityCurrent) return <span className="instructor-stat-pill">{classError ? 'Student activity unavailable' : 'Loading student activity…'}</span>
  const stats = topicProgress(data, entries)
  return <>{entries.some(item => item.type !== 'assessment' && !item.content.submissionOnly) && <span className="instructor-stat-pill">Materials accessed: {stats.access === null ? 'Not delivered' : `${stats.access}%`}{stats.access !== null && <progress aria-label="Teaching material access" value={stats.access} max="100" />}</span>}{entries.some(item => item.type === 'assessment') && <span className="instructor-stat-pill">Assessment average: {stats.average === null ? 'No scores yet' : `${stats.average}%`}{stats.average !== null && <progress aria-label="Average assessment score" value={stats.average} max="100" />}</span>}</>
}

export default function CourseTopicWeeks({ syllabus, plan, data, course, onSchedule, readOnly=false, announcements = [], onOpenAnnouncement, renderStream, planDisplay = 'modal', finished = NO_FINISHED_WEEKS }) {
  const { user } = useAuth()
  const workspace = useWorkspace(), academic = useAcademicRecords(), { health } = useAI(), navigate = useNavigate(), [params, setParams] = useSearchParams()
  const [expanded, setExpanded] = useWorkspaceViewState(`course:${syllabus.id}:${course?.block || ''}:topic-expanded`, () => new Set())
  const [readerId, setReaderId] = useWorkspaceViewState(`course:${syllabus.id}:${course?.block || ''}:reader`, null)
  const [readerMode, setReaderMode] = useWorkspaceViewState(`course:${syllabus.id}:${course?.block || ''}:mode`, 'document')
  const [trialId, setTrialId] = useState(null), [readerEditing, setReaderEditing] = useState(false), [dragging, setDragging] = useState(null), [target, setTarget] = useState(null), [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('')
  const [deliveryId, setDeliveryId] = useWorkspaceViewState(`course:${syllabus.id}:${course?.block || ''}:delivery`, null)
  const [revisionId, setRevisionId] = useWorkspaceViewState(`course:${syllabus.id}:${course?.block || ''}:revision`, null)
  const [settingsId, setSettingsId] = useWorkspaceViewState(`course:${syllabus.id}:${course?.block || ''}:delivery-settings`, null)
  const [hideId, setHideId] = useWorkspaceViewState(`course:${syllabus.id}:${course?.block || ''}:hide-delivery`, null)
  const [removeId, setRemoveId] = useWorkspaceViewState(`course:${syllabus.id}:${course?.block || ''}:remove-draft`, null)
  // Weeks open by default, except the finished ones, so the current week comes first. Collapse all keeps only headings and counts.
  const [collapsedWeeks, setCollapsedWeeks] = useWorkspaceViewState(`course:${syllabus.id}:${course?.block || ''}:weeks-collapsed`, () => new Set(finished.keys()))
  const [generateWeek, setGenerateWeek] = useWorkspaceViewState(`course:${syllabus.id}:${course?.block || ''}:generate`, null)
  const [weekEdit, setWeekEdit] = useWorkspaceViewState(`course:${syllabus.id}:${course?.block || ''}:week-editor`, null)
  const lock = useRef(false), uploadedFiles = useRef(new WeakMap())
  const { rows, saved: entries, weeks } = plan
  const teachingWeeks = rows.filter(row => !isOutlineExam(row))
  const lacksDrafts = groups => groups.some(group => { const gaps = topicGaps(group.entries.map(item => item.saved || item)); return gaps.material || gaps.assessment })
  const drafting = draftingReason({ readOnly, syllabus, finished, connected: health ? Boolean(health.ready || health.connection) : undefined,
    missing: weeks.some(({ week: number, row, groups }) => row && !isOutlineExam(row) && !finished.has(number) && lacksDrafts(groups)) })
  const weekFilter = weeks.some(row => String(row.week) === params.get('filterWeek')) ? params.get('filterWeek') : ''
  const selectFilter = value => {
    const query = new URLSearchParams(params)
    if (value) query.set('filterWeek', value); else query.delete('filterWeek')
    setParams(query, { replace: true })
  }
  const sourcePublication = data.publications.find(item => item.id === params.get('publication') && item.type !== 'assessment')
  const sourceMatches = sourcePublication && entries.filter(item => item.id === sourcePublication.content?.courseItemId || item.week === sourcePublication.week && item.type === sourcePublication.type && (item.content.title || item.title) === sourcePublication.title)
  const sourceEntry = params.has('item') ? entries.find(item => item.id === params.get('item') && item.type !== 'assessment') : sourceMatches?.length === 1 ? sourceMatches[0] : null
  const sourceReading = Boolean(params.get('item') || params.get('publication'))
  const openReader = (id, mode = 'document') => { setReaderEditing(false); setReaderMode(mode); setReaderId(id) }
  const closeReader = () => { setReaderId(null); setReaderMode('document'); setReaderEditing(false); setTrialId(null); if (sourceReading) { const query = new URLSearchParams(params); query.delete('item'); query.delete('publication'); setParams(query) } }
  const reader = sourceReading ? sourceEntry : entries.find(item => item.id === readerId), delivery = entries.find(item => item.id === deliveryId)
  const legacyPublication = !sourceReading && weeks.flatMap(week => week.entries).find(item => !item.saved && item.id === readerId)?.publication
  const readerPublication = reader?.status === 'published' && weeks.find(week => week.week === reader.week)?.entries.find(item => item.id === reader.id)?.publication
  const week = rows.find(row => row.week === Number(params.get('week'))), selectedTopic = week && weekTopics(week).find(topic => topic.id === params.get('topic'))
  const addType = ['material', 'assessment'].includes(params.get('add')) ? params.get('add') : null
  // A linked week (search, Pulse, a reader) is always shown.
  const linkedWeek = Number(params.get('week')) || null
  const focusTopic = params.get('focusTopic')
  const linkedTopic = weeks.find(week => week.week === linkedWeek)?.groups.some(group => group.topic.id === focusTopic)
  useEffect(() => {
    if (!linkedTopic) return
    setExpanded(previous => previous.has(`${linkedWeek}:${focusTopic}`) ? previous : new Set(previous).add(`${linkedWeek}:${focusTopic}`))
  }, [focusTopic, linkedTopic, linkedWeek, setExpanded])
  useEffect(() => { if (linkedWeek && collapsedWeeks.has(linkedWeek)) setCollapsedWeeks(previous => { const next = new Set(previous); next.delete(linkedWeek); return next }) }, [linkedWeek, collapsedWeeks, setCollapsedWeeks])
  // Opened from a link: the class header can fill a phone screen, so bring the linked week into view once.
  const arrivedAt = useRef(params.has('add') ? null : linkedWeek)
  useEffect(() => {
    if (!arrivedAt.current) return undefined
    const frame = requestAnimationFrame(() => {
      const section = document.querySelector(`.instructor-week[data-week="${arrivedAt.current}"]`), top = section?.getBoundingClientRect().top
      arrivedAt.current = null
      if (section && (top < 0 || top > window.innerHeight - 80)) section.scrollIntoView({ block: 'start' })
    })
    return () => cancelAnimationFrame(frame)
  }, [])
  const toggleWeek = week => setCollapsedWeeks(previous => { const next = new Set(previous); if (next.has(week)) next.delete(week); else next.add(week); return next })
  const expandAll = () => { setCollapsedWeeks(new Set()); setExpanded(new Set(rows.flatMap(row => isOutlineExam(row) ? [] : weekTopics(row).map(topic => `${row.week}:${topic.id}`)))) }
  const collapseAll = () => { setCollapsedWeeks(new Set(rows.map(row => row.week))); setExpanded(new Set()) }
  const adding = Boolean(selectedTopic && addType), addingFinished = adding && finished.has(week.week)
  const editing = adding && !addingFinished
  const blocked = readOnly || busy || workspace.loading || workspace.saving || editing
  const [weekMode, weekTarget] = (weekEdit || '').split(':')
  const editedWeek = teachingWeeks.find(row => row.week === Number(weekTarget) && !finished.has(row.week))
  const run = async task => {
    if (readOnly || lock.current) return
    lock.current = true; setBusy(true); setError('')
    try { await task(); void academic.load(true); return true } catch (failure) { setError(failure.message); return false } finally { lock.current = false; setBusy(false) }
  }
  const clearEditor = () => { const query = new URLSearchParams(params); ['add', 'topic', 'after', 'overall', 'generate'].forEach(key => query.delete(key)); setParams(query) }
  const toSources = useRef(false)
  // The references stand at the end of the plan, so the page goes there once the plan is drawn.
  useEffect(() => { if (toSources.current && showReferences()) toSources.current = false })
  const openSources = () => {
    const query = new URLSearchParams(params)
    for (const key of ['add', 'topic', 'after', 'overall', 'generate']) query.delete(key)
    query.set('plan', '1'); toSources.current = true; setParams(query)
  }
  const add = (row, topic, type, afterId, overall = false, generate = false) => {
    const query = new URLSearchParams(params); query.set('week', String(row.week)); query.set('topic', topic.id); query.set('add', type)
    if (afterId) query.set('after', afterId); else query.delete('after')
    if (overall) query.set('overall', '1'); else query.delete('overall')
    if (generate) query.set('generate', '1'); else query.delete('generate')
    setParams(query)
  }
  const removal = entries.find(entry => entry.id === removeId && ['draft', 'checked'].includes(entry.status) && !finished.has(entry.week))
  const removeDraft = async () => {
    if (!removal) return
    const removed = await run(() => workspace.commit(value => {
      assertOpenWeeks(finished, [removal.week])
      const current = value.content[removal.id]
      if (!current || current.status !== removal.status || current.week !== removal.week || jsonValue(current.content) !== jsonValue(removal.content)) throw new Error('This draft changed. Reopen it before removing it.')
      const content = { ...value.content }
      delete content[removal.id]
      return { ...value, content }
    }))
    if (removed) { setRemoveId(null); setNotice('Draft removed.') }
  }
  const updateOutline = async change => {
    if (readOnly) throw new Error('This semester is view-only.')
    await workspace.commit(value => {
      const current = value.syllabi.find(item => item.id === syllabus.id)
      if (!current || current.suspended || jsonValue(current.courseOutline) !== jsonValue(syllabus.courseOutline)) throw new Error('The outline changed. Reopen the course before editing the week.')
      const courseOutline = change(current.courseOutline, value.content)
      if (!courseOutline.some(row => !isOutlineExam(row) && row.ilos?.trim() && row.contents?.some(text => text.trim()))) throw new Error('Keep at least one teaching week with a topic and learning outcomes.')
      return { ...value, syllabi: value.syllabi.map(item => item === current ? { ...current, extractedCourseOutline: current.extractedCourseOutline || current.courseOutline, courseOutline } : item) }
    })
    void academic.load(true)
  }
  const saveWeek = async (week, sections) => {
    assertOpenWeeks(finished, [week])
    await updateOutline(outline => {
      if (weekMode === 'add') {
        if (outline.some(row => row.week === week) || !sections[0].contents.length || !sections[0].ilos) throw new Error('Choose an unused week and enter its topic and learning outcomes.')
        return [...outline, aggregateSections({ week }, sections)].sort((a, b) => a.week - b.week)
      }
      const original = new Map(weekSections(outline.find(row => row.week === week) || { week }).map(section => [section.id, { ...section, contents: section.contents.map(text => text.trim()).filter(Boolean), ilos: section.ilos.trim() }]))
      const edited = new Map(sections.filter(section => jsonValue(section) !== jsonValue(original.get(section.id))).map(section => [section.id, section]))
      // A topic taught over several weeks is one topic: changing it here would also change a week that is finished.
      assertOpenWeeks(finished, outline.filter(row => !isOutlineExam(row) && weekSections(row).some(section => edited.has(section.id))).map(row => row.week))
      return outline.map(row => isOutlineExam(row) || !weekSections(row).some(section => edited.has(section.id)) ? row
        : aggregateSections(row, weekSections(row).map(section => edited.get(section.id) || section)))
    })
    setNotice(`Week ${week} saved.`)
  }
  const hasSavedContent = (content, week) => Object.values(content).some(item => item.syllabusId === syllabus.id && item.week === week)
  const removeWeek = async week => {
    assertOpenWeeks(finished, [week])
    await updateOutline((outline, content) => {
      if (hasSavedContent(content, week)) throw new Error('This week contains saved teaching content and cannot be removed.')
      return outline.filter(row => row.week !== week)
    })
    if (weekFilter === String(week)) selectFilter('')
    setNotice(`Week ${week} removed.`)
  }
  const applyMove = async (from, to) => run(async () => {
    await workspace.commit(value => {
      const current = value.syllabi.find(item => item.id === syllabus.id)
      if (!current || jsonValue(current.courseOutline) !== jsonValue(syllabus.courseOutline)) throw new Error('The outline changed. Reopen the course before moving a week.')
      const moved = moveTeachingWeek(current.courseOutline, value.content, syllabus.id, from, to, finished)
      return { ...value, content: moved.content, syllabi: value.syllabi.map(item => item.id === syllabus.id ? { ...item, extractedCourseOutline: item.extractedCourseOutline || item.courseOutline, courseOutline: moved.outline, lastUpdated: new Date().toISOString() } : item) }
    })
    const query = new URLSearchParams(params); query.delete('moveFrom'); query.delete('moveTo'); setParams(query)
    setNotice('Week moved. Week labels remain chronological. Changed materials are drafts for review before delivery.')
  })
  const requestMove = (from, to) => {
    if (blocked || from === to || !teachingWeeks.some(row => row.week === from) || !teachingWeeks.some(row => row.week === to)) return
    let moved
    try { moved = moveTeachingWeek(rows, workspace.content, syllabus.id, from, to, finished) } catch (failure) { setError(failure.message); return }
    const published = entries.some(item => ['published', 'hidden'].includes(item.status) && moved.content[item.id]?.week !== item.week)
    if (published) { const query = new URLSearchParams(params); query.set('moveFrom', String(from)); query.set('moveTo', String(to)); setParams(query) }
    else void applyMove(from, to)
  }
  const moveFrom = teachingWeeks.find(row => row.week === Number(params.get('moveFrom'))), moveTo = teachingWeeks.find(row => row.week === Number(params.get('moveTo')))
  const deliver = entry => run(async () => {
    await workspace.commit(value => {
      const fresh = value.content[entry.id], current = value.syllabi.find(item => item.id === syllabus.id)
      if (!current || current.status !== 'active' || current.suspended || !fresh || fresh.status !== 'checked' || jsonValue(fresh.content) !== jsonValue(entry.content)) throw new Error('Review and check the current draft before delivery.')
      return { ...value, content: { ...value.content, [entry.id]: { ...fresh, status: 'published', deliveryMode: fresh.releaseAt ? 'manual' : 'block_schedule' } } }
    })
    await academic.load(true); setDeliveryId(null); setNotice('Checked course content delivered using the block-section schedules.')
  })
  // A week is scheduled by a saved block schedule, or by the class schedule of a block without saved dates.
  const calendar = course ? termCalendar(data.institutional, course.semester, course.academicYear) : null
  const savedBlock = name => (data.deliverySchedules || []).some(schedule => schedule.syllabus_id === syllabus.id && schedule.block_section === name)
  // When a checked or delivered item opens for each block: the block's saved window, otherwise its class schedule.
  const blockDelivery = entry => course ? deliveryLine(weekDeliveries(entry.week, course.blocks, course.slots || {}, (data.deliverySchedules || []).filter(schedule => schedule.syllabus_id === syllabus.id), calendar)) : ''
  const scheduled = entry => Boolean(entry.releaseAt) || (data.deliverySchedules || []).some(schedule => schedule.syllabus_id === syllabus.id && (!course || course.blocks.includes(schedule.block_section)) && schedule.windows.some(window => window.week === entry.week))
    || Boolean(calendar && course.blocks.some(name => !savedBlock(name) && weekMeetings(course.slots?.[name] || [], calendar, entry.week).length))
  const revise = entry => run(async () => {
    assertOpenWeeks(finished, [entry.week])
    await workspace.commit(value => {
      const current = value.content[entry.id]
      if (!current || !['published','hidden'].includes(current.status) || jsonValue(current.content) !== jsonValue(entry.content)) throw new Error('This delivered version changed. Reopen the current copy.')
      return {...value,content:{...value.content,[entry.id]:{...current,status:'draft'}}}
    })
    setRevisionId(null); openReader(entry.id)
  })
  const hide = entry => run(async () => {
    await workspace.commit(value => {
      const current = value.content[entry.id]
      if (!current || current.status !== 'published' || jsonValue(current.content) !== jsonValue(entry.content)) throw new Error('This item changed. Reopen the current copy.')
      return {...value,content:{...value.content,[entry.id]:{...current,status:'hidden'}}}
    })
  })
  const revision = entries.find(entry => entry.id === revisionId && ['published','hidden'].includes(entry.status) && !finished.has(entry.week))
  // Delivered work is protected until a revision is prepared; the work of a finished week stays as it was taught.
  const readerFinished = reader && finished.get(reader.week), readerProtected = Boolean(reader && (readerFinished || ['published', 'hidden'].includes(reader.status)))
  const check = entry => run(async () => {
    if (entry.type === 'assessment' && !entry.content.fileAssessment && (!entry.content.questions?.length || entry.content.questions.some(question => !question.text?.trim()))) throw new Error('Complete the assessment questions before marking it checked.')
    await workspace.commit(value => {
      const fresh = value.content[entry.id]
      if (!fresh || jsonValue(fresh.content) !== jsonValue(entry.content) || fresh.status !== 'draft') throw new Error('This draft changed. Open the current copy before checking it.')
      return { ...value, content: { ...value.content, [entry.id]: { ...fresh, status: 'checked', outOfAlignment: false } } }
    })
    pulseBus.progress('courseware-checked', entry.id)
  })
  const saveReader = content => workspace.commit(value => {
    assertOpenWeeks(finished, [reader.week])
    const fresh = value.content[reader.id]
    if (!fresh || ['published','hidden'].includes(fresh.status) || fresh.week !== reader.week || jsonValue(fresh.content) !== jsonValue(reader.content)) throw new Error('This content changed. Reopen the current copy before editing.')
    return { ...value, content: { ...value.content, [reader.id]: { ...fresh, content, status: 'draft' } } }
  })
  const attachFile = async (entry,files) => {
    const saved=await run(async()=>{
      assertOpenWeeks(finished,[entry.week])
      if(workspace.loading||workspace.saving)throw new Error('Wait for the current workspace save, then save the selected attachment again.')
      if(workspace.conflict||workspace.error)throw new Error(workspace.error||'Resolve the workspace conflict in Settings before saving the attachment.')
      const attachments=[]
      for(const file of files){
        if(!uploadedFiles.current.has(file))uploadedFiles.current.set(file,await uploadTeachingFile(syllabus.id,file))
        attachments.push(uploadedFiles.current.get(file))
      }
      await workspace.commit(value=>{
        const current=value.content[entry.id]
        if(!current||!['draft','checked'].includes(current.status)||current.week!==entry.week||jsonValue(current.content)!==jsonValue(entry.content))throw new Error('This teaching draft changed. Reopen the current copy before attaching the file.')
        const existingAttachments = current.content.attachments || []
        const content = {
          ...current.content,
          attachments: [...existingAttachments, ...attachments],
          originalAttachments: current.content.originalAttachments || !existingAttachments.some(file => file.path),
          ...(current.type === 'assessment' ? { submissionBin: true } : {}),
        }
        return { ...value, content: { ...value.content, [entry.id]: { ...current, status: 'draft', content } } }
      })
      for(const file of files)uploadedFiles.current.delete(file)
    })
    if(!saved)throw new Error('The attachment was not saved. Resolve the reported workspace error and retry; your selected file is retained in this dialog.')
  }
  // Links attach to drafts like files, without an upload; the resource stays with its provider.
  const attachLink = async (entry, link) => {
    const saved = await run(async () => {
      assertOpenWeeks(finished, [entry.week])
      if (workspace.loading || workspace.saving) throw new Error('Wait for the current workspace save, then add the link again.')
      if (workspace.conflict || workspace.error) throw new Error(workspace.error || 'Resolve the workspace conflict in Settings before adding the link.')
      await workspace.commit(value => {
        const current = value.content[entry.id]
        if (!current || !['draft', 'checked'].includes(current.status) || current.week !== entry.week || jsonValue(current.content) !== jsonValue(entry.content)) throw new Error('This teaching draft changed. Reopen the current copy before adding the link.')
        if ((current.content.attachments || []).some(item => item.url === link.url)) throw new Error('This link is already attached.')
        return { ...value, content: { ...value.content, [entry.id]: { ...current, status: 'draft', content: { ...current.content, attachments: [...(current.content.attachments || []), link] } } } }
      })
    })
    if (!saved) throw new Error('The link was not added. Resolve the reported workspace error and retry.')
  }
  const planOpen = planDisplay === 'inline' || params.get('plan') === '1'
  const showPlan = (week, topic) => {
    const query = new URLSearchParams(params)
    query.set('plan', '1')
    for (const [key, value] of Object.entries({ week, filterWeek: week, focusTopic: topic })) {
      if (value) query.set(key, String(value))
      else query.delete(key)
    }
    setParams(query)
  }
  const closePlan = () => {
    const query = new URLSearchParams(params)
    for (const key of ['plan', 'filterWeek', 'focusTopic', 'week']) query.delete(key)
    setParams(query)
  }
  const rowFor = week => rows.find(row => row.week === week)
  const itemActions = (entry, topic) => {
    const saved = entry.saved
    const row = rowFor(entry.week), locked = finished.has(entry.week)
    const actions = []
    if (saved && ['draft', 'checked'].includes(saved.status)) {
      actions.push({ label: 'Delivery settings', disabled: blocked, onSelect: () => setSettingsId(saved.id) })
      if (!locked) {
        actions.push({ label: 'Edit draft', icon: Pencil, onSelect: () => openReader(saved.id) })
        actions.push({ label: 'Remove draft', icon: Trash2, disabled: blocked, onSelect: () => setRemoveId(saved.id) })
      }
    }
    if (saved?.status === 'draft') actions.push({ label: 'Mark checked', icon: Check, disabled: blocked, onSelect: () => void check(saved) })
    if (saved?.status === 'checked') actions.push({ label: 'Deliver to students', icon: ClipboardCheck, disabled: blocked, onSelect: () => setDeliveryId(saved.id) })
    if (!locked && saved && ['published', 'hidden'].includes(saved.status)) actions.push({ label: 'Edit (prepare draft revision)', icon: Pencil, disabled: blocked, onSelect: () => setRevisionId(saved.id) })
    if (saved?.status === 'published') actions.push({ label: 'Remove from delivery', icon: Trash2, disabled: blocked, onSelect: () => setHideId(saved.id) })
    if (!locked && row && topic && entry.type !== 'assessment' && !entry.content.submissionOnly) {
      actions.push({ label: 'Add teaching material', icon: Plus, disabled: blocked, onSelect: () => add(row, topic, 'material') })
      if (saved && isTeachingMaterial(saved)) {
        const items = topicEntries(entries.filter(item => item.week === row.week), topic.id, weekTopics(row).length === 1)
        if (!items.some(item => item.type === 'assessment' && !item.content.overallAssessment && (item.content.afterMaterialId === saved.id || item.content.coverage?.materialIds?.includes(saved.id) || items[items.indexOf(saved) + 1] === item))) {
          actions.push({ label: 'Add assessment after this material', icon: Plus, disabled: blocked, onSelect: () => add(row, topic, 'assessment', saved.id) })
        }
      }
    }
    return actions
  }
  const settings = entries.find(entry => entry.id === settingsId && ['draft', 'checked'].includes(entry.status))
  const hiding = entries.find(entry => entry.id === hideId && entry.status === 'published')
  const attachBlocked=busy||workspace.loading||workspace.saving?'Wait for the current save to finish before saving the selected file.':workspace.error|| (workspace.conflict?'Resolve the workspace conflict in Settings before saving the attachment.':'')
  const renderEntry = (entry, topicItems, row, topic, index, overall = false) => {
    const covered = entry.content.coverage?.materialIds
    const expected = entry.type !== 'assessment' ? [] : entry.content.afterMaterialId ? [entry.content.afterMaterialId] : assessmentCoverage(topicItems, entry.id, overall || Boolean(entry.content.overallAssessment))
    const locked = finished.has(entry.week)
    const stale = !locked && covered && (covered.some(id => !topicItems.some(item => item.id === id && isTeachingMaterial(item))) || !entry.content.customCoverage && expected.some(id => !covered.includes(id)))
    return <div className="instructor-sequence-item" key={entry.id}><div className="instructor-sequence-heading"><span className="badge badge-draft">{entry.type === 'assessment' ? 'Assessment' : entry.content.submissionOnly ? 'Submission bin' : 'Teaching material'}</span><strong>{entry.content.title || entry.title}</strong><span className="text-sm text-muted">{entry.status === 'published' ? 'Delivered' : entry.status === 'checked' ? 'Checked' : entry.status === 'hidden' ? 'Hidden' : 'Draft'}</span><ProgressPills data={data} entries={[entry]} /></div>
      {['checked', 'published'].includes(entry.status) && blockDelivery(entry) && <p className="text-sm text-muted instructor-block-delivery" aria-label={`Delivery of ${entry.content.title || entry.title} by block`}>{entry.status === 'published' ? 'Delivery: ' : 'Opens when delivered: '}{blockDelivery(entry)}</p>}
      {entry.type === 'assessment' && <p className="text-sm text-muted">{overall || entry.content.overallAssessment ? 'Covers all topic teaching materials.' : `Covers ${plural((covered || expected).length, 'teaching material')}.`}{stale && ' Teaching materials changed. Review this assessment’s coverage.'}</p>}
      <div className="instructor-topic-actions">
        <button className="btn btn-secondary btn-sm" onClick={() => openReader(entry.id)}><Eye size={14} />Open</button>
        {!readOnly && !locked && ['draft', 'checked'].includes(entry.status) && <><button className="btn btn-ghost btn-sm" onClick={() => openReader(entry.id)}><Pencil size={14} />Edit draft</button><button className="btn btn-ghost btn-sm" disabled={blocked} onClick={() => setRemoveId(entry.id)}><Trash2 size={14} />Remove draft</button></>}
        {!readOnly && entry.status === 'draft' && <button className="btn btn-secondary btn-sm" disabled={blocked} onClick={() => void check(entry)}><Check size={14} />Mark checked</button>}
        {!readOnly && entry.status === 'checked' && <button className="btn btn-primary btn-sm" disabled={blocked} onClick={() => setDeliveryId(entry.id)}>Deliver to students</button>}
        {!readOnly && !locked && ['published','hidden'].includes(entry.status) && <button aria-busy={Boolean(busy)} className="btn btn-secondary btn-sm" disabled={blocked} onClick={() => setRevisionId(entry.id)}>{busy && <Spinner />}Prepare draft revision</button>}
        {!readOnly && entry.status === 'published' && <button className="btn btn-ghost btn-sm" disabled={blocked} onClick={() => setHideId(entry.id)}>Remove from delivery</button>}
        {!readOnly && !locked && isTeachingMaterial(entry) && <div className="instructor-topic-actions course-material-followup" aria-label={`Work after ${entry.content.title || entry.title}`}>
          {!topicItems.slice(index + 1).some(item => item.type === 'assessment' && (!item.content.overallAssessment && (item.content.afterMaterialId === entry.id || item.content.coverage?.materialIds?.includes(entry.id) || item === topicItems[index + 1]))) && <><button className="btn btn-secondary btn-sm" disabled={blocked} onClick={() => add(row, topic, 'assessment', entry.id)}><ClipboardCheck size={14} />Add assessment after this material</button>
          <button className="btn btn-secondary btn-sm" disabled={blocked} onClick={() => add(row, topic, 'assessment', entry.id, false, true)}><Sparkles size={14} />Generate assessment with AI</button></>}
        </div>}
      </div>
    </div>
  }
  const renderLegacy = entry => <div className="instructor-sequence-item" key={entry.id}>
    <div className="instructor-sequence-heading"><span className="badge badge-draft">{entry.type === 'assessment' ? 'Assessment' : entry.content.submissionOnly ? 'Submission bin' : 'Teaching material'}</span><strong>{entry.title}</strong><span className="text-sm text-muted">Delivered</span></div>
    {entry.publication?.content && <button type="button" className="btn btn-secondary btn-sm" onClick={() => openReader(entry.id)}>Open</button>}
  </div>
  const planContent = <>
    {planDisplay !== 'inline' && drafting && <DraftingReason reason={drafting} />}
    <div className="instructor-week-tools" role="group" aria-label="Show or hide weeks"><button type="button" className="btn btn-ghost btn-sm" onClick={expandAll}><ChevronsUpDown size={14} aria-hidden="true" />Expand all</button><button type="button" className="btn btn-ghost btn-sm" onClick={collapseAll}><ChevronsDownUp size={14} aria-hidden="true" />Collapse all</button>
      <label className="instructor-week-filter">Show<select className="form-input" aria-label="Show week" value={weekFilter} onChange={event => selectFilter(event.target.value)}><option value="">All weeks</option>{weeks.map(row => <option key={row.week} value={String(row.week)}>Week {row.week}</option>)}</select></label>
      {!readOnly && <button type="button" className="btn btn-secondary btn-sm" disabled={blocked || rows.length >= 52} onClick={() => setWeekEdit('add')}><Plus size={14} aria-hidden="true" />Add teaching week</button>}
    </div>
    {!readOnly && finished.size > 0 && <p className="reader-notice instructor-finished-note"><Lock size={14} aria-hidden="true" /><span>Finished weeks are read-only: their topics, materials and assessments stay as they were taught. A week finishes when the next one opens for a block. Opening dates are in Block section.</span>{onSchedule && <button type="button" className="btn btn-ghost btn-sm" onClick={onSchedule}>Open Block section</button>}</p>}
    {weeks.filter(row => !weekFilter || String(row.week) === weekFilter).map(({ week: number, row: outline, groups, entries: weekEntries, other }) => {
      const row = outline || { week: number }, index = teachingWeeks.findIndex(item => item.week === row.week), exam = isOutlineExam(row)
      const locked = finished.get(row.week), movable = !readOnly && index >= 0 && !locked
      const lacking = movable && !exam && lacksDrafts(groups), complete = movable && !exam && groups.length > 0 && !lacking
      const weekPosts = announcements.filter(post => post.week === row.week), collapsed = collapsedWeeks.has(row.week), panel = `week-panel-${syllabus.id}-${row.week}`
      return <section key={row.week} className={`instructor-week ${target === row.week ? 'is-drop-target' : ''}`} data-week={row.week} onDragOver={event => { if (movable && dragging !== null && !blocked) { event.preventDefault(); setTarget(row.week) } }} onDragLeave={() => setTarget(null)} onDrop={event => { event.preventDefault(); const from = Number(event.dataTransfer.getData('text/edupulse-week')); setTarget(null); setDragging(null); if (movable && from === dragging) requestMove(from, row.week) }}>
        <header>{movable && <><button className="btn btn-ghost btn-sm" draggable={!blocked} aria-label={`Drag week ${row.week}`} disabled={blocked} onDragStart={event => { setDragging(row.week); event.dataTransfer.setData('text/edupulse-week', String(row.week)) }} onDragEnd={() => { setDragging(null); setTarget(null) }}><GripVertical size={16} /></button><button className="btn btn-ghost btn-sm" aria-label={`Move week ${row.week} up`} disabled={blocked || index === 0 || finished.has(teachingWeeks[index - 1].week)} onClick={() => requestMove(row.week, teachingWeeks[index - 1].week)}><ArrowUp size={15} /></button><button className="btn btn-ghost btn-sm" aria-label={`Move week ${row.week} down`} disabled={blocked || index === teachingWeeks.length - 1} onClick={() => requestMove(row.week, teachingWeeks[index + 1].week)}><ArrowDown size={15} /></button></>}<h2 className="instructor-week-title"><button type="button" className="instructor-week-toggle" aria-expanded={!collapsed} aria-controls={panel} onClick={() => toggleWeek(row.week)}><ChevronDown size={16} aria-hidden="true" />Week {row.week}{exam ? ' — Examination' : ''}</button></h2>{locked && <span className="class-chip instructor-week-finished" title={finishedReason(locked)}><Lock size={12} aria-hidden="true" />Finished</span>}<span className="instructor-week-counts">{weekCounts(weekEntries, weekPosts)}</span><ProgressPills data={data} entries={weekEntries} /></header>
        {locked && <p className="text-sm text-muted instructor-week-reason">{finishedReason(locked)}</p>}
        {movable && <div className="instructor-week-edit-actions">
          {lacking && <button type="button" className="btn btn-secondary btn-sm" disabled={blocked} onClick={() => setGenerateWeek(String(row.week))} aria-label={`Generate drafts for Week ${row.week}`}><Sparkles size={14} aria-hidden="true" />Generate drafts</button>}
          {complete && <span className="text-sm text-muted">{draftingReason({ syllabus, week: row.week, missing: false }).text}</span>}
          <button type="button" className="btn btn-ghost btn-sm" disabled={blocked} onClick={() => setWeekEdit(`edit:${row.week}`)} aria-label={`Edit Week ${row.week}`}><Pencil size={14} aria-hidden="true" />Edit week</button>
          <button type="button" className="btn btn-ghost btn-sm" disabled={blocked || teachingWeeks.length <= 1 || hasSavedContent(workspace.content, row.week)} onClick={() => setWeekEdit(`remove:${row.week}`)} aria-label={`Remove Week ${row.week}`}><Trash2 size={14} aria-hidden="true" />Remove week</button>
        </div>}
        <div id={panel} hidden={collapsed}>
        {weekPosts.length > 0 && <section className="instructor-week-announcements" aria-label={`Announcements for week ${row.week}`}><h3>Announcements</h3>{weekPosts.map(post => <button type="button" key={post.id} className="btn btn-ghost btn-sm" onClick={() => onOpenAnnouncement?.(post.id)}><Megaphone size={14} aria-hidden="true" />{post.title}{post.block ? ` (block ${post.block})` : ''}</button>)}</section>}
        {exam ? <p className="instructor-topic-context">{row.assessments}</p> : groups.map(({ topic, entries: items, overall }) => {
          const key = `${row.week}:${topic.id}`, regular = items.filter(item => item !== overall && !item.content.overallSubmission)
          const overallBins = items.filter(item => item.content.overallSubmission)
          const authorItems = items.flatMap(item => item.saved ? [item.saved] : [])
          const authorRegular = regular.flatMap(item => item.saved ? [item.saved] : [])
          const materials = authorItems.filter(isTeachingMaterial)
          return <details className="instructor-topic" key={topic.id} open={expanded.has(key)} onToggle={event => { const open = event.currentTarget.open; setExpanded(previous => { const next = new Set(previous); if (open) next.add(key); else next.delete(key); return next }) }} data-topic={topic.id}><summary><ChevronDown className="instructor-topic-chevron" size={16} aria-hidden="true" /><strong>{topic.title}</strong><ProgressPills data={data} entries={items} /></summary>
            <div className="instructor-topic-context"><strong>Contents</strong><p>{topic.contents.join('\n')}</p>{topic.ilos && <><strong>Learning outcomes</strong><p>{topic.ilos}</p></>}</div>
            <p className="text-sm text-muted"><strong>Teaching-learning activities:</strong> {topic.activities || 'Add the teaching materials for this topic.'}</p>
            {materialWorkGroups(regular).map(({ item, followUp }) => {
              const render = entry => entry.saved ? renderEntry(entry.saved, authorRegular, row, topic, authorRegular.indexOf(entry.saved)) : renderLegacy(entry)
              return <div key={item.id}>{render(item)}{followUp.length > 0 && <div className="class-material-work" aria-label={`Work after ${item.content.title || item.title}`}>{followUp.map(render)}</div>}</div>
            })}
            {readOnly && <p className="text-sm text-muted">{drafting.text}</p>}
            {!readOnly && !locked && <div className="instructor-topic-actions">
              <button className="btn btn-primary btn-sm" disabled={blocked} onClick={() => add(row, topic, 'material')}><Plus size={14} />Add teaching material</button>
              <button className="btn btn-secondary btn-sm" disabled={blocked} onClick={() => add(row, topic, 'material', undefined, false, true)}><Sparkles size={14} />Generate teaching material with AI</button>
              {materials.length > 0 && authorRegular.at(-1)?.type !== 'assessment' && <button className="btn btn-secondary btn-sm" disabled={blocked} onClick={() => add(row, topic, 'assessment')}><ClipboardCheck size={14} />Add assessment</button>}
            </div>}
            {!readOnly && !locked && !materials.length && <p className="text-sm text-muted">{NEEDS_MATERIAL}</p>}
            {(!readOnly && !locked || overall || overallBins.length > 0) && <section className="instructor-course-form" aria-label={`Overall work for ${topic.title}`}>
              <h3>Overall topic work</h3>
              {overallBins.map(entry => entry.saved ? renderEntry(entry.saved, authorItems, row, topic, authorItems.indexOf(entry.saved), true) : renderLegacy(entry))}
              {overall ? (overall.saved ? renderEntry(overall.saved, authorItems, row, topic, authorItems.indexOf(overall.saved), true) : renderLegacy(overall)) : !readOnly && !locked && <div className="instructor-topic-actions">
                <button className="btn btn-secondary btn-sm" disabled={blocked || !materials.length} onClick={() => add(row, topic, 'assessment', undefined, true)}><Plus size={14} />Add overall assessment</button>
                <button className="btn btn-secondary btn-sm" disabled={blocked || !materials.length} onClick={() => add(row, topic, 'assessment', undefined, true, true)}><Sparkles size={14} />Generate overall assessment with AI</button>
              </div>}
            </section>}
          </details>
        })}
        {other.length > 0 && <details className="instructor-topic"><summary><Files size={16} /><strong>Other saved content for this week</strong></summary>{other.map(entry => entry.saved ? <div className="instructor-sequence-item" key={entry.id}><strong>{entry.content.title || entry.title}</strong><button className="btn btn-secondary btn-sm" onClick={() => openReader(entry.id)}>Open saved content</button></div> : renderLegacy(entry))}</details>}
        </div>
      </section>
    })}
    <section className="instructor-source-section"><SyllabusSources syllabus={syllabus} defaultOpen readOnly={readOnly}/></section>
  </>
  return <>
    {renderStream?.({ showPlan, itemActions, openDraft: openReader, drafting, generateDrafts: () => setGenerateWeek('next'),
      addMaterial: (week, topic, generate = false) => add(rowFor(week), topic, 'material', undefined, false, generate),
      addAssessment: (week, topic, afterId, overall = false, generate = false) => add(rowFor(week), topic, 'assessment', afterId, overall, generate) })}
    {!readOnly && addingFinished && <p role="alert">{finishedMessage([week.week])}</p>}
    {sourceReading && !reader && <p role="alert">The referenced teaching content is no longer available in this course.</p>}
    {busy && <LoadingStatus label="Updating teaching content..." />}{error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    {!readOnly && removal && <ModalLayer onDismiss={() => { if (!busy) setRemoveId(null) }}>
      <section className="modal-content" role="dialog" aria-modal="true" aria-label="Remove course draft">
        <h2>Remove course draft</h2>
        <p>Remove {removal.content.title || removal.title} from this topic?</p>
        {error && <p role="alert">{error}</p>}
        <div className="instructor-topic-actions">
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setRemoveId(null)}>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void removeDraft()}>{busy && <Spinner />}Remove draft</button>
        </div>
      </section>
    </ModalLayer>}
    {planOpen && (planDisplay === 'inline'
      ? <section className="instructor-drafting-plan" aria-labelledby={`drafting-plan-${syllabus.id}`}>
          <header className="class-section-heading"><div><h2 id={`drafting-plan-${syllabus.id}`}>Drafting</h2><p>Prepare teaching materials and assessments from this class’s approved syllabus. Drafts stay private until you check and deliver them.</p></div>
            {drafting ? <DraftingReason reason={drafting} /> : <div className="class-section-tools"><button type="button" className="btn btn-primary" disabled={blocked} onClick={() => setGenerateWeek('next')}><Sparkles size={16} aria-hidden="true" />Generate drafts</button></div>}</header>
          {planContent}
        </section>
      : <PageModal title="Manage teaching plan" closeLabel="Close teaching plan" onClose={closePlan} bodyClassName="classroom">{planContent}</PageModal>)}
    {!readOnly && hiding && <ModalLayer onDismiss={() => { if (!busy) setHideId(null) }}>
      <section className="modal-content" role="dialog" aria-modal="true" aria-label="Remove from delivery">
        <h2>Remove from delivery</h2>
        <p>{hiding.content.title} will be hidden from students. Recorded scores and reading history stay saved.</p>
        {error && <p role="alert">{error}</p>}
        <div className="instructor-topic-actions">
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setHideId(null)}>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={blocked} onClick={async () => { if (await hide(hiding)) { setHideId(null); setNotice('Item removed from delivery.') } }}>Remove from delivery</button>
        </div>
      </section>
    </ModalLayer>}
    {legacyPublication?.content && <PageModal title={legacyPublication.title} closeLabel="Close course content" onClose={closeReader} bodyClassName="reader-page-body">
      {legacyPublication.type === 'assessment' && !legacyPublication.content.fileAssessment ? <DeliveredAssessment key={legacyPublication.id + ":" + legacyPublication.source_version} publication={legacyPublication} course={course} data={data} readOnly={readOnly} /> : <DocumentViewer content={{ ...legacyPublication.content, title: legacyPublication.title }} embedded readOnly />}
    </PageModal>}
    {!readOnly && !editing && (weekMode === 'add' && rows.length < 52 || ['edit', 'remove'].includes(weekMode) && editedWeek) && <TeachingWeekEditor key={weekEdit} mode={weekMode} row={editedWeek} rows={rows} finished={finished} onClose={() => setWeekEdit(null)} onSave={saveWeek} onRemove={removeWeek} />}
    {!readOnly && !editing && generateWeek && <GenerateDrafts syllabus={syllabus} finished={finished} startWeek={generateWeek === 'next' ? linkedWeek : Number(generateWeek)} onClose={() => setGenerateWeek(null)}
      onOpenSources={() => { setGenerateWeek(null); openSources() }} onOpen={id => { setGenerateWeek(null); openReader(id) }} onSaved={() => void academic.load(true)} />}
    {!readOnly && editing && <TopicContentForm key={`${week.week}:${selectedTopic.id}:${addType}:${params.get('after')}:${params.get('overall')}`} syllabus={syllabus} week={week.week} topic={selectedTopic} entries={topicEntries(entries.filter(item => item.week === week.week), selectedTopic.id, weekTopics(week).length === 1)} type={addType} generate={params.get('generate') === '1'} afterId={params.get('after')} overall={params.get('overall') === '1'} onClose={clearEditor} onAttachSources={openSources} onSaved={id => { if (params.get('generate') === '1') pulseBus.progress('courseware-generated', `${syllabus.courseCode}, week ${week.week}`); clearEditor(); openReader(id); void academic.load(true) }} />}
    {reader && (
      <PageModal title={reader.content.title} subtitle={[`Week ${reader.week}`, reader.type === 'assessment' ? 'Assessment' : 'Teaching material', sourceCount(reader.content)].filter(Boolean).join(' · ')} closeLabel="Close course content" onClose={closeReader} bodyClassName="reader-page-body">
        {readerPublication && !sourceReading && user?.authenticated && !user.supportSubject && <TopicWorkPanel key={readerPublication.id} publication={readerPublication} teacher readOnly={readOnly} />}
        {error && <p role="alert" className="reader-notice">{error}</p>}
        {readerFinished ? <div className="reader-notice"><p className="text-muted">{finishedMessage([reader.week])} {finishedReason(readerFinished)}</p></div> : readerProtected && <div className="reader-notice"><p className="text-muted">This delivered version is protected. Prepare a draft revision before editing or attaching files.</p>{!readOnly && !sourceReading && <button aria-busy={Boolean(busy)} className="btn btn-secondary" onClick={() => { setReaderId(null); setReaderMode('document'); setReaderEditing(false); setRevisionId(reader.id) }}>{busy && <Spinner />}Prepare draft revision</button>}</div>}
        {reader.type === 'assessment' && !reader.content.fileAssessment && !readerPublication && !sourceReading && trialId !== reader.id && <div className="reader-notice"><button className="btn btn-secondary btn-sm" onClick={() => setTrialId(reader.id)}>Test attempt</button><span className="text-muted"> Answer this assessment as a student would. It is marked with your answer key and never saved.</span></div>}
        {reader.type === 'assessment' && !reader.content.fileAssessment ? (
          readerPublication && !sourceReading
            ? <DeliveredAssessment key={readerPublication.id + ':' + readerPublication.source_version} publication={readerPublication} course={course} data={data} readOnly={readOnly} origin={reader.content} />
            : trialId === reader.id
              ? <AssessmentTrial key={reader.id} content={reader.content} onClose={() => setTrialId(null)} />
              : readOnly || sourceReading || readerProtected
                ? <ReadOnlyAssessment content={reader.content} />
                : <AssessmentEditor onAttachFile={files => attachFile(reader, files)} onSubmissionBinChange={enabled => saveReader({ ...reader.content, submissionBin: enabled })} onAttachLink={link => attachLink(reader, link)} attachBlocked={attachBlocked} key={reader.id} content={{ ...reader.content, _storeId: reader.id }} topics={rows.find(row => row.week === reader.week)?.contents || []} onBack={closeReader} onSave={async questions => { if (!await run(() => saveReader({ ...reader.content, questions, totalPoints: questions.length }))) throw new Error('The current draft could not be saved.'); }} />
        ) : (
          <>
            {isTeachingMaterial(reader) && !sourceReading && <div className="reader-notice course-reader-mode">
              <div className="instructor-topic-actions" role="group" aria-label="Teaching material view">
                <button type="button" className={readerMode === 'document' ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'} aria-pressed={readerMode === 'document'} disabled={readerEditing} onClick={() => setReaderMode('document')}>Document</button>
                <button type="button" className={readerMode === 'presentation' ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'} aria-pressed={readerMode === 'presentation'} disabled={readerEditing} onClick={() => setReaderMode('presentation')}>Presentation</button>
                {readerEditing && <span className="text-sm text-muted">Save or cancel edits before changing views.</span>}
              </div>
            </div>}
            {readerMode === 'presentation' && isTeachingMaterial(reader) && !sourceReading ? (
              <PresentationViewer key={reader.id} content={{ ...reader.content, _storeId: reader.id }} cacheKey={reader.id} readOnly={readOnly || readerProtected} onEditingChange={setReaderEditing} onBack={() => setReaderMode('document')} onSave={async sections => { if (!await run(() => saveReader({ ...reader.content, sections, readableTeaching: sections.some(section => section.body?.trim()) }))) throw new Error('The current draft could not be saved.'); }} />
            ) : (
              <>
                {!readOnly && !sourceReading && !readerFinished && isTeachingMaterial(reader) && <AdvancedReadingToggle key={`advanced:${reader.id}`} checked={Boolean(reader.content.advancedReading)} protectedVersion={['published', 'hidden'].includes(reader.status)} disabled={Boolean(attachBlocked)} save={async enabled => { if (!await run(() => saveReader({ ...reader.content, advancedReading: enabled }))) throw new Error('The advanced reading marker could not be saved.'); }} />}
                <DocumentViewer embedded onAttachFile={!readOnly && !sourceReading && !readerProtected ? files => attachFile(reader, files) : undefined} onAttachLink={!readOnly && !sourceReading && !readerProtected ? link => attachLink(reader, link) : undefined} attachBlocked={attachBlocked} key={reader.id} content={{ ...reader.content, _storeId: reader.id }} readOnly={readOnly || sourceReading || readerProtected} onEditingChange={setReaderEditing} onBack={closeReader} onSave={async sections => { if (!await run(() => saveReader({ ...reader.content, sections, readableTeaching: sections.some(section => section.body?.trim()) }))) throw new Error('The current draft could not be saved.'); }} />
              </>
            )}
          </>
        )}
      </PageModal>
    )}
    {!readOnly && delivery && <ModalLayer onDismiss={() => setDeliveryId(null)}><section className="modal-content" role="dialog" aria-modal="true" aria-label="Deliver course content"><h2>Deliver {delivery.content.title}</h2><p className="text-sm text-muted">{delivery.releaseAt ? 'This item opens at the date and time you set.' : 'This week opens for each block at its scheduled class start.'}</p>{!scheduled(delivery) && <p>Set an opening date and class start for this week in Block sections, or ask the Dean to record when classes start.</p>}{syllabus.status !== 'active' && <p>The syllabus of this class is not active, so nothing can be delivered. Activate it on the Syllabus page.</p>}<div className="instructor-topic-actions">{syllabus.status !== 'active' && <button type="button" className="btn btn-secondary" onClick={() => navigate('/syllabus?tab=mine')}>Open Syllabus</button>}<button className="btn btn-secondary" onClick={() => {setDeliveryId(null);onSchedule?.()}}>Open Block sections</button><button type="button" className="btn btn-secondary" onClick={() => { setDeliveryId(null); setSettingsId(delivery.id) }}>Set delivery</button><button className="btn btn-primary" disabled={blocked || delivery.status !== 'checked' || !scheduled(delivery) || syllabus.status !== 'active'} onClick={() => void deliver(delivery)}>Deliver checked content</button></div>{delivery.type === 'assessment' && !delivery.content.fileAssessment && <DeliverySettings id={delivery.id} item={delivery} blockScheduling initiallyOpen onClose={() => { setDeliveryId(null); void academic.load(true) }} />}</section></ModalLayer>}
    {!readOnly && revisionId && <ModalLayer onDismiss={() => setRevisionId(null)}><section className="modal-content" role="dialog" aria-modal="true" aria-label="Prepare draft revision"><h2>Prepare draft revision</h2>{revision ? <><p>{revision.content.title} will be unavailable to students while you revise and check it. Recorded scores and reading history stay saved.</p><button aria-busy={Boolean(busy)} className="btn btn-primary" disabled={blocked} onClick={() => void revise(revision)}>{busy && <Spinner />}Prepare draft revision</button></> : <p>This delivered content is no longer available for revision.</p>}<button className="btn btn-secondary" disabled={busy} onClick={() => setRevisionId(null)}>Cancel</button></section></ModalLayer>}
    {!readOnly && moveFrom && moveTo && <ModalLayer onDismiss={() => { const query = new URLSearchParams(params); query.delete('moveFrom'); query.delete('moveTo'); setParams(query) }}><section className="modal-content" role="dialog" aria-modal="true" aria-label="Move delivered teaching week"><h2>Move week {moveFrom.week} to week {moveTo.week}?</h2><p>Some affected materials are already delivered. The moved materials will return to drafts for review and will be unavailable to students until delivered again. Recorded scores and history are retained.</p><button aria-busy={Boolean(busy)} className="btn btn-primary" disabled={busy} onClick={() => void applyMove(moveFrom.week, moveTo.week)}>{busy && <Spinner />}Move weeks and prepare drafts</button><button className="btn btn-secondary" disabled={busy} onClick={() => { const query = new URLSearchParams(params); query.delete('moveFrom'); query.delete('moveTo'); setParams(query) }}>Cancel</button></section></ModalLayer>}
    {!readOnly && settings && <PageModal title="Set delivery" subtitle={settings.content.title} onClose={() => setSettingsId(null)}>
      <DeliverySettings id={settings.id} item={settings} initiallyOpen onClose={() => setSettingsId(null)} />
    </PageModal>}
  </>
}

function AdvancedReadingToggle({ checked, protectedVersion, disabled, save }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [value, setValue] = useState(checked)
  useEffect(() => { if (!busy) setValue(checked) }, [checked, busy])
  const toggle = async event => {
    const enabled = event.target.checked
    setValue(enabled); setBusy(true); setError('')
    try { await save(enabled) } catch (failure) { setValue(!enabled); setError(failure.message) }
    finally { setBusy(false) }
  }
  return <div className="reader-notice">
    <label>{busy && <Spinner />}<input type="checkbox" checked={value} disabled={disabled || busy || protectedVersion} onChange={toggle}/> Advanced reading</label>
    <p className="text-sm text-muted">{protectedVersion ? 'Prepare a draft revision to change this marker.' : 'Students can take a mock quiz from advanced reading once it is delivered. Scores stay separate from your assessments.'}</p>
    {error && <p role="alert">{error}</p>}
  </div>
}
