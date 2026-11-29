import { terms } from '../lib/rag/text.js'
import { PERFORMANCE_ROLES } from '../lib/access.js'
import { ROLE_TITLES } from '../lib/authRoles.js'
import { WEB_REQUEST } from './workTools.js'
import { correctActionWords } from './typos.js'

// Operator: turns a Pulse conversation into proposed app actions. Rule-based and
// deterministic, like the Planner and the Guardian: model output never decides
// or runs an action. Every proposal that changes data waits for the user's
// Confirm in the Pulse panel; searches and page changes only read or navigate.

const APPROVED_INTAKE = /\b(?:approved|upload|import|save|register)\b[^.?!]{0,60}\bsyllab(?:us|i)\b|\bsyllab(?:us|i)\b[^.?!]{0,40}\b(?:approved|upload|import|save|register)\b/i
const REGISTER = /\b(register|enrol+|enroll|import|add|upload|load|put)\b[^.?!]{0,50}\b(students?|class\s*lists?|rosters?|master\s*lists?|learners?|block|section)\b|\b(class\s*list|roster|master\s*list)\b/i
const FILE = /\b(file|save|add|put|upload|store|keep|organi[sz]e|categori[sz]e|assign|tag|move|index)\b[^.?!]{0,50}\b(to|under|in|into|for|with)\b[^.?!]{0,40}\b(course|class|subject|library|folder|[A-Z]{2,5}\s?-?\d{1,3})/i
const WHICH_COURSE = /\b(which|what)\s+(course|class|subject)\b|\b(belongs?|related|relevant)\s+to\b|\bthis\s+is\s+(?:for|from|in)\b/i
const STUDY = /\b(reviewers?|study\s+guides?|flash\s?cards?|practice\s+(?:questions?|quiz(?:zes)?|tests?|items?)|self[-\s]?tests?|summar(?:y|i[sz]e)|key\s+points|main\s+points|notes?|outline|explain|quiz\s+me|lesson\s+plan|handouts?)\b/i
const SUMMARY = /\b(summar(?:y|i[sz]e)|key\s+points|main\s+points|overview|tl;?dr)\b/i
const GENERATE = /\b(generate|create|draft|make|prepare|build|produce)\b/i
const WEEK = /\b(?:week|wk)\.?\s*(\d{1,2})\b/i
const COURSEWARE = /\b(courseware|materials?|lessons?|lecture\s+notes|activit(?:y|ies)|assessments?|quiz(?:zes)?|content)\b/i
const NAVIGATE = /\b(?:buksan|ipakita|pumunta\s+sa|dalhin\s+(?:mo\s+)?ako\s+sa|redirect\s+(?:me|us)(?:\s+to)?|go\s+to|open|take\s+me\s+to|bring\s+me\s+to|navigate\s+to|show\s+me|switch\s+to|where\s+(?:is|are|can\s+i\s+(?:find|start|build))|i\s+want\s+to\s+see)\b/i
const GUIDE = /\b(?:guide\s+me|walk\s+me\s+through|walkthrough|step[-\s]by[-\s]step|help\s+me\s+(?:start|build|create|fill))\b/i
const SEARCH = /^(?:please\s+|can\s+you\s+|could\s+you\s+|help\s+me\s+)?(?:find|search(?:\s+for)?|look\s*up|look\s+for|locate|who\s+is|is\s+there|do\s+i\s+have|check\s+if)\b|\bis\s+.{2,60}?\s+(?:registered|enrolled|listed|in\s+(?:my|the|this)\s+(?:class|course|list|roster|block|section|file))\b/i
const REFERENCES = /\b(books?|textbooks?|readings?|articles?|papers?|journals?|bibliograph\w*|scholarly|references?)\b/i
const CONTENT_QUESTION = /\b(what|why|how|explain|define|describe|says?|discuss\w*|mention\w*)\b/i

/** Pages Pulse may open, with the roles each route allows (src/App.jsx). */
export const PAGES = [
  { path: '/student-monitoring?tab=students', label: 'Student Monitoring → Students', words: /\b(registered\s+students|class\s*lists?|rosters?|registrations?)\b/i, roles: ['instructor'] },
  { path: '/syllabus?tab=builder', label: 'Syllabus > Syllabus Builder', words: /\b(?:syllabus\s+builder|(?:new|build(?:ing)?|creat(?:e|ing)|start(?:ing)?|draft(?:ing)?)\b[^.?!]{0,65}\bsyllabus|syllabus\b[^.?!]{0,40}\b(?:build|creat|start))\b/i, roles: ['instructor'] },
  { path: '/syllabus?tab=repository', label: 'Syllabus > Shared Repository', words: /\b(shared\s+)?repository\b/i, roles: ['instructor'] },
  { path: '/syllabus?tab=mine', label: 'Syllabus → My Syllabus', words: /\bsyllab(us|i)\b/i, roles: ['instructor'] },
  { path: '/student-monitoring', label: 'Student Monitoring', words: /\bstudent\s+monitoring\b/i, roles: ['instructor'] },
  { path: '/student-monitoring?tab=assessments', label: 'Student Monitoring → Assessment Scores', words: /\b(scoring\s+sheet|scores?\s+sheet|assessment\s+scores?)\b/i, roles: ['instructor'] },
  { path: '/assessment', label: 'Practice Assessments', words: /\b(assessments?|quizz?(es)?)\b/i, roles: ['student'] },
  { path: '/dashboard', label: 'Home', words: /\b(my\s+courses|courseware|materials?|lessons?)\b/i, roles: ['student'] },
  { path: '/instructors', label: 'Instructors', words: /\b(instructors?|faculty|teachers?)\b/i, roles: ['dean', 'associate_dean'] },
  { path: '/students', label: 'Students', words: /\b(students?|class\s*lists?|blocks?|sections?)\b/i, roles: ['dean', 'associate_dean'] },
  { path: '/records?tab=loads', label: 'Course → Course loads', words: /\b(course\s+loading|course\s+loads?|loading)\b/i, roles: ['dean', 'associate_dean'] },
  { path: '/records', label: 'Course', words: /\b(courses?|records?|edusuite)\b/i, roles: ['dean', 'associate_dean'] },
  { path: '/records', label: 'Records', words: /\b(records?|edusuite|class\s*lists?|blocks?)\b/i, roles: ['associate_dean'] },
  { path: '/course-loading', label: 'Course Loading', words: /\b(course\s+loading|course\s+loads?|loading)\b/i, roles: ['associate_dean'] },
  { path: '/courseware', label: 'Course', words: /\b(my\s+courses|courses?|courseware|materials?|lessons?)\b/i, roles: ['instructor', 'dean', 'associate_dean'] },
  { path: '/monitor', label: 'Monitor', words: /\bmonitor(ing)?\b/i, roles: ['dean', 'associate_dean'] },
  { path: '/performance', label: 'Performance', words: /\b(performance|progress|scores?|grades?)\b/i, roles: PERFORMANCE_ROLES.filter(role=>role!=='instructor') },
  { path:'/student-monitoring?tab=assessments',label:'Student Monitoring → Assessment Scores',words:/\b(performance|progress|scores?|grades?)\b/i,roles:['instructor'] },
  { path: '/settings?tab=ai-provider', label: 'Settings → AI & Knowledge', words: /\b(ai\s+settings|ai\s+(?:&|and)\s+knowledge|ai\s+provider)\b/i, roles: 'all' },
  { path: '/settings?tab=keyboard-shortcuts', label: 'Keyboard Shortcuts', words: /\b(?:keyboard|shortcuts?|hotkeys?)\b/i, roles: 'all' },
  { path: '/settings?tab=help', label: 'Help & Support', words: /\bhelp(\s+(?:&|and)\s+support)?\b/i, roles: 'all' },
  { path: '/settings', label: 'Settings', words: /\b(settings|preferences|profile)\b/i, roles: 'all' },
  { path: '/notifications', label: 'Notifications', words: /\bnotifications?\b/i, roles: 'all' },
  // Instructors and students call their landing page Home; academic management keeps its Dashboard.
  { path: '/dashboard', label: 'Home', words: /\b(dashboard|home(\s*page)?)\b/i, roles: ['instructor', 'student'] },
  { path: '/dashboard', label: 'Dashboard', words: /\b(dashboard|home(\s*page)?)\b/i, roles: ['admin', 'dean', 'associate_dean'] },
]
const allowed = (page, role) => page.roles === 'all' || page.roles.includes(role)

const fold = text => String(text || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
const compact = text => fold(text).replace(/[^a-z0-9]+/g, '')
const codePattern = code => new RegExp(`(?:^|[^a-z0-9])${fold(code).split(/[^a-z0-9]+/).filter(Boolean).join('[\\s-]*')}(?![a-z0-9])`, 'i')
const isExam = row => !row?.ilos && /examination/i.test(row?.assessments || '')

/** The newest usable syllabus for a course: active first, then the latest edit. */
export function pickSyllabus(syllabi, code) {
  const rank = s => (s.status === 'active' ? 2 : s.status === 'archived' ? -1 : 1)
  return syllabi.filter(s => s.courseCode === code && s.status !== 'archived').sort((a, b) => rank(b) - rank(a) || String(b.lastUpdated || '').localeCompare(String(a.lastUpdated || '')))[0] || null
}

/**
 * Courses Pulse can act on, from the curriculum plus the syllabi and registrations in the
 * workspace. `yours` marks the courses a person teaches (syllabus or class list) or is enrolled in.
 */
export function courseCatalog({ curriculum, syllabi = [], registrations = [], enrolled = null, role, userId }) {
  return curriculum.map(course => {
    const syllabus = pickSyllabus(syllabi, course.code)
    const yours = role === 'student' ? Boolean(enrolled?.has(course.code)) : Boolean((syllabus && !syllabus.sample) || registrations.some(r => r.courseCode === course.code && r.uploadedBy === userId))
    return { code: course.code, title: course.title, description: course.description || '', outcomes: course.programOutcomes || [], yearLevel: course.yearLevel, syllabus, yours }
  })
}

/** Courses named in a text by code ("IT 102", "it-102") or by full title ("Computer Programming 1"). */
export function findCourseMentions(text, catalog) {
  const value = fold(text)
  const hits = catalog.filter(course => codePattern(course.code).test(value) || (course.title.length >= 8 && value.includes(fold(course.title))))
  // "WMAD 303" names "WMAD 303-1" when that is the only course it can mean.
  if (!hits.length) {
    const partial = catalog.filter(course => /-\d+$/.test(course.code) && codePattern(course.code.replace(/-\d+$/, '')).test(value))
    if (partial.length === 1) return partial
  }
  return hits.sort((a, b) => b.code.length - a.code.length)
}

/** Text that describes a course for matching, with where each part comes from. */
function courseProfile(course) {
  const parts = [{ text: course.title, where: 'course title', weight: 3 }, { text: course.description, where: 'course description', weight: 1.5 }, ...course.outcomes.map(text => ({ text, where: 'program outcome', weight: 1 }))]
  for (const row of course.syllabus?.courseOutline || []) {
    if (isExam(row)) continue
    const topics = (row.contents || []).filter(Boolean).join('; ')
    if (topics) parts.push({ text: topics, where: `Week ${row.week} topics`, weight: 2 })
    if (row.ilos) parts.push({ text: row.ilos, where: `Week ${row.week} learning outcomes`, weight: 1.5 })
  }
  return parts
}
export const profileText = course => courseProfile(course).map(p => p.text).join('. ').slice(0, 2000)

/**
 * Ranks courses for a material by weighted term overlap (TF-IDF over the course
 * profiles). Each suggestion lists the matched words and where in the course they
 * appear, so the reason is visible. A course named in the file name or text wins.
 */
export function rankCourses(text, catalog, { fileName = '', limit = 3, floor = 0.35 } = {}) {
  const words = fold(text.slice(0, 60000)).match(/[a-z0-9]+/g) || []
  const surface = new Map()
  const tf = new Map()
  for (const word of words) {
    const [term] = terms(word)
    if (!term || term.length < 3 || /^\d+$/.test(term)) continue
    tf.set(term, (tf.get(term) || 0) + 1)
    if (!surface.has(term)) surface.set(term, word)
  }
  const profiles = catalog.map(course => {
    const weights = new Map(), where = new Map()
    for (const part of courseProfile(course)) for (const term of new Set(terms(part.text))) {
      if (term.length < 3 || /^\d+$/.test(term)) continue
      if ((weights.get(term) || 0) < part.weight) { weights.set(term, part.weight); where.set(term, part.where) }
    }
    return { course, weights, where }
  })
  const df = new Map()
  for (const p of profiles) for (const term of p.weights.keys()) df.set(term, (df.get(term) || 0) + 1)
  const idf = term => Math.log((profiles.length + 1) / ((df.get(term) || 0) + 0.5))
  const named = new Set(findCourseMentions(`${fileName} ${text.slice(0, 4000)}`, catalog).map(c => c.code))
  const scored = profiles.map(({ course, weights, where }) => {
    let score = 0, norm = 0
    const matched = []
    for (const [term, weight] of weights) {
      const w = weight * idf(term)
      norm += w
      const count = tf.get(term)
      if (!count) continue
      const contribution = w * Math.log(1 + count)
      score += contribution
      matched.push({ term, word: surface.get(term) || term, where: where.get(term), contribution })
    }
    const lexical = norm ? score / Math.sqrt(norm) : 0
    matched.sort((a, b) => b.contribution - a.contribution)
    return { code: course.code, title: course.title, yours: course.yours, named: named.has(course.code), lexical, score: lexical * (course.yours ? 1.15 : 1) + (named.has(course.code) ? 100 : 0), matched: matched.slice(0, 6).map(({ word, where }) => ({ word, where })) }
  }).filter(s => s.score > 0).sort((a, b) => b.score - a.score)
  // Weak runners-up (a single shared common word) are noise, not suggestions.
  return labelMatches(scored.filter(s => s.score >= floor * scored[0].score)).slice(0, limit)
}

function labelMatches(ranked) {
  return ranked.map((entry, i) => ({ ...entry, strength: entry.named ? 'named' : i === 0 && (!ranked[1] || entry.score >= 1.5 * ranked[1].score) && entry.matched.length >= 2 ? 'strong' : 'possible' }))
}

/**
 * Re-ranks the lexical shortlist with the embedding model (the server's similarity
 * action). Falls back to the lexical order when the model is unavailable.
 */
export async function refineCourses(text, ranked, catalog, similarity, signal) {
  // Without the model, the keyword ranking stands, with its usual cut-off for weak matches.
  const keywordOnly = () => ({ ranked: labelMatches(ranked.filter(s => s.score >= 0.35 * ranked[0].score)).slice(0, 3), method: 'keyword match' })
  if (!ranked.length || !similarity) return keywordOnly()
  try {
    const shortlist = ranked.slice(0, 12)
    const excerpt = text.replace(/\[\[(?:Page|Slide) \d+\]\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 800)
    // The similarity action accepts course profiles of up to 2,000 characters.
    const matrix = await similarity([excerpt], shortlist.map(entry => `${entry.code} ${profileText(catalog.find(c => c.code === entry.code))}`.slice(0, 2000)), signal)
    const semantic = matrix[0] || []
    const top = Math.max(...shortlist.map(s => s.lexical), 1e-9)
    const combined = shortlist.map((entry, i) => ({ ...entry, semantic: semantic[i] ?? 0, score: (entry.named ? 100 : 0) + 0.6 * (semantic[i] ?? 0) + 0.4 * (entry.lexical / top) + (entry.yours ? 0.05 : 0) }))
    combined.sort((a, b) => b.score - a.score)
    return { ranked: labelMatches(combined.filter(s => s.score >= 0.5 * combined[0].score)).slice(0, 3), method: 'meaning (embeddings) and keyword match' }
  } catch (error) {
    if (signal?.aborted) throw error
    return keywordOnly()
  }
}

/** A course's syllabus as a cited reference for Pulse answers (RAG over the user's own records). */
export function syllabusReference(course) {
  const s = course.syllabus
  if (!s) return null
  const weeks = (s.courseOutline || []).map(row => isExam(row)
    ? `Week ${row.week}: ${row.assessments || 'Examination'}`
    : `Week ${row.week}: topics ${(row.contents || []).filter(Boolean).join('; ') || 'not set'}. Learning outcomes: ${row.ilos || 'not set'}.${row.activities ? ` Activities: ${row.activities}.` : ''}${row.assessments ? ` Assessments: ${row.assessments}.` : ''}`)
  const text = [`# ${s.courseCode} ${s.courseTitle || course.title} syllabus`, `Status: ${s.status}${s.version ? `, version ${s.version}` : ''}.`, s.courseDescription || course.description ? `## Course description\n${s.courseDescription || course.description}` : '', weeks.length ? `## Course outline\n${weeks.join('\n')}` : ''].filter(Boolean).join('\n')
  return { title: `${s.courseCode} syllabus (${s.sample ? 'sample record' : 'your workspace'})`, text: text.slice(0, 18000) }
}

/** Removes the request words around a search ("is Maria Reyes in this list?" → "Maria Reyes"). */
export function searchQuery(message) {
  return message
    .replace(/^(?:please\s+|can\s+you\s+|could\s+you\s+|help\s+me\s+)?(?:find|search(?:\s+for)?|look\s*up|look\s+for|locate|who\s+is|is\s+there|do\s+i\s+have|check\s+if)\b/i, ' ')
    .replace(/^\s*is\s+/i, ' ')
    .replace(/\b(?:registered|enrolled|listed)\b.*$/i, ' ')
    .replace(/\b(?:in|on|from|within|among)\s+(?:my|the|this|our|these)\s+(?:class(?:es)?|courses?|lists?|class\s*lists?|rosters?|blocks?|sections?|files?|workspace|records?)\b.*$/i, ' ')
    .replace(/\b(?:a\s+)?(?:students?|learners?)\s+(?:named|called)\b/i, ' ')
    .replace(/\b(?:please|my|the|a|an|any|all|for|named|called)\b/gi, ' ')
    .replace(/[?!.,;:"“”]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120)
}

const tokensOf = query => fold(query).split(/[^a-z0-9@._-]+/).filter(t => t.length >= 2 && !['in', 'of', 'and', 'or', 'to', 'is'].includes(t))
function matchScore(query, haystack) {
  const tokens = tokensOf(query)
  if (!tokens.length) return 0
  const hay = fold(haystack), packed = compact(haystack)
  const hits = tokens.filter(t => hay.includes(t) || packed.includes(compact(t)))
  if (hits.length < tokens.length) return 0
  return 1 + (hay.includes(fold(query)) || packed.includes(compact(query)) ? 1 : 0)
}

/**
 * Searches the records a person can see: class lists they registered (and any
 * attached list), courses, syllabi, courseware drafts and library documents.
 * Every hit names the record it came from and where to open it.
 */
export function searchRecords(query, { role, userId, catalog = [], registrations = [], rosters = [], syllabi = [], content = {}, documents = [] }) {
  const results = []
  const add = (group, hit) => results.push({ group, ...hit })
  for (const roster of rosters) for (const s of roster.students) {
    const score = matchScore(query, `${s.Name} ${s.StudentID} ${s.Email} ${s.Block}`)
    if (score) add('In the attached class list', { score, title: s.Name, detail: [s.StudentID, s.Block, s.Email].filter(Boolean).join(' · '), source: roster.fileName })
  }
  const own = registrations.filter(r => role !== 'instructor' || r.uploadedBy === userId)
  for (const r of own) {
    for (const s of r.students || []) {
      const score = matchScore(query, `${s.Name} ${s.StudentID} ${s.Email} ${s.Block}`)
      if (score) add('Registered students', { score, title: s.Name || s.StudentID, detail: [s.StudentID, `${r.courseCode} · ${r.blockSection}`].filter(Boolean).join(' · '), source: r.fileName || 'class list', path: role === 'instructor' ? '/student-monitoring?tab=students' : '/records' })
    }
    const score = matchScore(query, `${r.courseCode} ${r.courseTitle || ''} ${r.blockSection}`)
    if (score) add('Class lists', { score, title: `${r.courseCode} · ${r.blockSection}`, detail: `${r.studentCount} students · ${r.status === 'active' ? 'Active' : 'Pending'}`, source: r.fileName || 'class list', path: role === 'instructor' ? '/student-monitoring?tab=students' : '/records' })
  }
  for (const course of catalog) {
    const score = matchScore(query, `${course.code} ${course.title}`)
    if (!score) continue
    const path = role === 'student' ? '/courseware' : role === 'instructor' ? (course.syllabus ? '/syllabus?tab=mine' : '/syllabus?tab=builder') : ['dean', 'associate_dean'].includes(role) ? '/course-loading' : null
    add('Courses', { score: score + (course.yours ? 0.5 : 0), title: `${course.code} — ${course.title}`, detail: course.syllabus ? `Syllabus: ${course.syllabus.status.replace(/_/g, ' ')}${course.syllabus.sample ? ' (sample)' : ''}` : role === 'student' ? (course.yours ? 'Enrolled' : 'Curriculum course') : 'No syllabus in your workspace', source: 'BSIT curriculum', path })
  }
  for (const [id, item] of Object.entries(content)) {
    const title = item.title || item.content?.title || ''
    const score = matchScore(query, `${title} week ${item.week} ${item.type}`)
    if (!score || (role === 'student' && item.status !== 'published')) continue
    const syllabus = syllabi.find(s => s.id === item.syllabusId)
    add('Courseware', { score, title, detail: `${syllabus?.courseCode || 'Course'} · Week ${item.week} · ${item.type} · ${item.status}`, source: 'Courseware', path: role === 'instructor' && syllabus ? `/courseware?tab=builder&course=${encodeURIComponent(syllabus.id)}&week=${item.week}` : '/courseware', id })
  }
  for (const document of documents) {
    const score = matchScore(query, `${document.title} ${document.file_name || ''} ${document.quality?.course || ''}`)
    if (score) add('Knowledge library', { score, title: document.title, detail: `${document.chunks} passages${document.page_count ? ` · ${document.page_count} pages` : ''}`, source: document.file_name || 'knowledge library', documentId: document.id, path: '/settings?tab=ai-provider' })
  }
  const order = ['In the attached class list', 'Registered students', 'Class lists', 'Courses', 'Courseware', 'Knowledge library']
  return results.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || b.score - a.score).filter((hit, i, list) => list.findIndex(h => h.group === hit.group && h.title === hit.title && h.detail === hit.detail) === i).slice(0, 12)
}

const VIEW_NAMES = [
  ['associate_dean', /\b(?:(?:assoc(?:iate)?\.?\s+deans?|program\s+coordinators?))\b/i],
  ['instructor', /\b(?:instructors?|teachers?|faculty)\b/i],
  ['dean', /\bdeans?\b/i],
  ['student', /\b(?:students?|learners?)\b/i],
  ['admin', /\b(?:system\s+admin(?:istrator)?|admin(?:istrator)?)\b/i],
]
const requestedView = message => VIEW_NAMES.find(([, words]) => words.test(message))?.[0]

// "Open / redirect me to / log in as the account of <person>". Only the verified System Admin may enter
// another person's account view, so the name is read by rules here and checked against the live directory later.
const ROLE_WORDS = String.raw`associate\s+deans?|assoc\.?\s+deans?|program\s+coordinators?|instructors?|teachers?|faculty|professors?|deans?|students?|learners?`
const ACCOUNT_ROLES = [['associate_dean', /^(?:assoc|associate|program)/i], ['instructor', /^(?:instructor|teacher|faculty|professor)/i], ['dean', /^dean/i], ['student', /^(?:student|learner)/i]]
const NOT_A_PERSON = new Set(['mo', 'ang', 'ng', 'sa', 'ako', 'akin', 'ko', 'nga', 'lang', 'naman', 'ba', 'ni', 'kay', 'si', 'mga', 'as', 'to', 'of', 'for', 'the', 'a', 'an', 'this', 'that', 'my', 'our', 'your', 'his', 'her', 'their', 'its', 'me', 'us', 'him', 'them', 'it', 'one', 'someone', 'somebody', 'anyone', 'person', 'people', 'user', 'users', 'account', 'accounts', 'profile', 'view', 'dashboard', 'student', 'students', 'learner', 'learners', 'instructor', 'instructors', 'teacher', 'teachers', 'faculty', 'dean', 'deans', 'associate', 'program', 'coordinator', 'coordinators', 'admin', 'administrator', 'system', 'self', 'own', 'current', 'selected', 'another', 'other', 'different', 'any', 'each', 'all', 'every'])
const PERSON = String.raw`([\p{L}\p{N}][\p{L}\p{N}.'’@_-]*(?:\s+[\p{L}\p{N}][\p{L}\p{N}.'’@_-]*){0,7})`
const ACCOUNT_THING = String.raw`(?:(?:authenticated|logged-?in|actual|real|own)\s+)*(?:account|ui|interface|dashboard|workspace|portal|view|log-?in|(?:authenticated|logged-?in)\s+profile)`
const ACCOUNT_VERB = /\b(?:open|redirect|take|bring|send|switch|go|navigate|show|see|view|enter|access|visit|log\s*in|login|sign\s*in|impersonate|buksan|ipakita|dalhin|ilipat|pasukin)\b/gi
const ACCOUNT_OF = new RegExp(String.raw`^(?:(${ROLE_WORDS})(?:['’]s)?\s+)?${ACCOUNT_THING}\s+(?:of|for|belonging\s+to|ni|kay)\s+(?:the\s+)?${PERSON}`, 'iu')
const ACCOUNT_POSSESSIVE = new RegExp(String.raw`^${PERSON}['’]s?\s+(?:(${ROLE_WORDS})\s+)?${ACCOUNT_THING}\b`, 'iu')
const ACCOUNT_NAMED = new RegExp(String.raw`^${PERSON}\s+(?:(?:authenticated|logged-?in)\s+)?(?:account|log-?in)\b`, 'iu')
const ACCOUNT_AS = new RegExp(String.raw`^as\s+(?:the\s+)?${PERSON}`, 'iu')
const PERSON_ONLY = new RegExp(String.raw`^${PERSON}`, 'iu')
const accountParts = (rest, action) => {
  let match = ACCOUNT_OF.exec(rest)
  if (match) return [match[2], match[1]]
  if ((match = ACCOUNT_POSSESSIVE.exec(rest))) return [match[1], match[2]]
  if ((match = ACCOUNT_NAMED.exec(rest)) && match[1].includes(' ')) return [match[1]]
  if ((match = ACCOUNT_AS.exec(rest))) return [match[1]]
  if (action === 'impersonate' && (match = PERSON_ONLY.exec(rest))) return [match[1]]
  if (action === 'switch' && (match = PERSON_ONLY.exec(rest)) && match[1].includes(' ')) return [match[1]]
  return null
}
/** { name, role? } when the message asks to open the account view of a named person, else null. */
export function accountRequest(message) {
  const text = String(message || '').replace(/\s+/g, ' ').trim()
  if (text.length < 8 || text.length > 300) return null
  for (const verb of text.matchAll(ACCOUNT_VERB)) {
    const rest = text.slice(verb.index + verb[0].length).replace(/^\s*(?:(?:me|us|mo)\b\s*)?(?:(?:to|into|in|on|up|through|at|sa)\b\s*)?(?:(?:the|a|an|my|ang)\b\s*)?/i, '')
    const parts = accountParts(rest, fold(verb[0]).replace(/\s+/g, ''))
    if (!parts) continue
    const raw = String(parts[0]), name = raw.replace(/\s+(?:and|then|so|because|but|please|pls|po|para|tapos|kasi|now|as|thanks?|thank\s+you)\b.*$/i, '').replace(/[.'’-]+$/, '').trim()
    const tokens = name.split(' ').filter(Boolean), real = tokens.filter(token => !NOT_A_PERSON.has(fold(token).replace(/[^a-z0-9]/g, '')))
    // A role, a pronoun or a page name ("the dashboard of the dean", "open the view of student monitoring") is not a person.
    if (!real.length || real.every(token => PAGES.some(page => page.words.test(token)))) continue
    const roleWord = parts[1] || new RegExp(String.raw`\bas\s+(?:an?\s+|the\s+)?(${ROLE_WORDS})\b`, 'i').exec(raw)?.[1]
    const role = roleWord && ACCOUNT_ROLES.find(([, words]) => words.test(fold(roleWord)))?.[0]
    return { name: name.slice(0, 120), ...(role ? { role } : {}) }
  }
  return null
}

/**
 * Pages the message names, for a reply that found no matching record, so the answer ends at a
 * place to look instead of a dead end. Only pages this role can open; one page per destination.
 */
export function pagesForTopic(message, role, limit = 2) {
  const seen = new Set()
  return PAGES.filter(page => page.words.test(message) && allowed(page, role) && !['/settings', '/notifications', '/dashboard'].includes(page.path.split('?')[0]))
    .filter(page => !seen.has(page.path) && seen.add(page.path)).slice(0, limit).map(({ path, label }) => ({ path, label }))
}

/** Keep a named account view with its destination. Only the verified owner may switch views. */
export function pageFor(message, role, { canSwitchRoles = false, history = [] } = {}) {
  const correction = /^(?:please\s+)?(?:no\b|not\s+(?:mine|my)|i\s+meant\b|instead\b)/i.test(message.trim())
  const prior = correction && history.slice(-6).reverse().find(item => item.role === 'user' && NAVIGATE.test(item.content || item.text || '') && /\bdashboard\b/i.test(item.content || item.text || ''))
  const view = requestedView(message) || (prior && requestedView(prior.content || prior.text || ''))
  if (view && ((NAVIGATE.test(message) && /\b(?:dashboard|view|home)\b/i.test(message)) || prior)) {
    const page = PAGES.find(item => item.path === '/dashboard')
    return { ...page, label: `${ROLE_TITLES[view]} ${['instructor', 'student'].includes(view) ? 'Home' : 'Dashboard'}`, viewRole: view, ...(!canSwitchRoles && view !== role ? { denied: true } : {}) }
  }
  if (!NAVIGATE.test(message) && !GUIDE.test(message)) return null
  const rest = message.replace(NAVIGATE, ' ')
  const page = PAGES.find(p => p.words.test(rest) && allowed(p, role))
  if (page) return page
  const blocked = PAGES.find(p => p.words.test(rest))
  return blocked ? { ...blocked, denied: true } : null
}

/**
 * Plans what Pulse should do with one message. Returns the proposals to show
 * and whether the message should also go to the answer pipeline (chat).
 *
 * attachments: [{ title, fileName, text, roster }] where roster comes from parseRoster.
 */
export function planOperator({ message, attachments = [], role, canSwitchRoles = false, catalog = [], currentCourse = null, history = [] }) {
  // Intent is read from the corrected words; names in searches and account requests keep the original spelling.
  const spelled = message.trim(), text = correctActionWords(spelled)
  const rosters = attachments.filter(a => a.roster)
  let materials = attachments.filter(a => !a.roster)
  const proposals = []
  let chat = Boolean(text)
  const mentioned = findCourseMentions(text, catalog)
  const canLibrary = role !== 'guest'

  const account = !attachments.length && !mentioned.length && accountRequest(spelled)
  if (account) return { proposals: [canSwitchRoles ? { type: 'open-account', ...account } : { type: 'notice', text: `Opening another person’s account view is limited to the verified System Admin, so I did not search for it. To see whether ${account.name} is in the records your role can open, ask “Who is ${account.name}?”.` }], chat: false, task: 'auto', mentioned }

  if (rosters.length) {
    const asksAbout = SEARCH.test(text) || /\b(how\s+many|who|count|list)\b/i.test(text)
    if (role === 'instructor') {
      if (asksAbout) proposals.push({ type: 'search', query: searchQuery(spelled) || spelled })
      if (!asksAbout || REGISTER.test(text)) for (const roster of rosters) proposals.push({ type: 'register', attachment: roster, courseCode: mentioned[0]?.code || roster.detectedCourse || '', block: roster.roster.block })
      chat = Boolean(text) && !REGISTER.test(text) && !asksAbout && CONTENT_QUESTION.test(text)
    } else if (['dean', 'associate_dean', 'admin'].includes(role) && rosters.some(r => r.classList)) {
      // A registrar class list goes to the block import, which matches it to an assigned block before anything is saved.
      proposals.push({ type: 'class-list-import', attachments: rosters.filter(r => r.classList) })
      if (asksAbout) proposals.push({ type: 'search', query: searchQuery(spelled) || spelled })
      chat = Boolean(text) && !asksAbout && CONTENT_QUESTION.test(text)
    } else {
      proposals.push({ type: 'notice', text: `${rosters.map(r => r.fileName).join(', ')} looks like a class list. Only instructors register class lists, in Student Monitoring → Students.${role === 'student' ? ' Ask your instructor if your name is missing.' : ''}` })
      if (asksAbout) proposals.push({ type: 'search', query: searchQuery(spelled) || spelled })
      chat = Boolean(text) && !asksAbout && CONTENT_QUESTION.test(text)
    }
  }

  // An approved syllabus file goes to My Syllabus' approved intake, which reads, checks and saves it on confirmation.
  const syllabi = role === 'instructor' ? materials.filter(a => a.syllabus && /\.(?:pdf|docx)$/i.test(a.fileName || '')) : []
  if (syllabi.length && (!text || APPROVED_INTAKE.test(text))) {
    for (const file of syllabi) proposals.push({ type: 'approved-syllabus', attachment: file, courseCode: file.syllabus.sections[0]?.parsed.courseCode || mentioned[0]?.code || '' })
    materials = materials.filter(a => !syllabi.includes(a))
    if (!materials.length) return { proposals, chat: false, task: 'auto', mentioned }
  }

  if (materials.length) {
    const wantsFile = FILE.test(text) || WHICH_COURSE.test(text)
    const wantsStudy = STUDY.test(text) || CONTENT_QUESTION.test(text)
    if (!text) {
      for (const material of materials) proposals.push({ type: 'file', attachment: material, courseCode: mentioned[0]?.code || '', compact: false })
      proposals.push({ type: 'study', attachments: materials })
      chat = false
    } else if (wantsFile && canLibrary) {
      for (const material of materials) proposals.push({ type: 'file', attachment: material, courseCode: mentioned[0]?.code || '', compact: false })
      chat = wantsStudy && !WHICH_COURSE.test(text)
    } else if (canLibrary && !REGISTER.test(text)) {
      // The answer comes first; filing the material under a course is offered beneath it.
      for (const material of materials) proposals.push({ type: 'file', attachment: material, courseCode: mentioned[0]?.code || '', compact: true, after: true })
    }
    return { proposals, chat, task: chat && SUMMARY.test(text) ? 'summarize' : chat && GENERATE.test(text) && STUDY.test(text) ? 'draft' : 'auto', mentioned }
  }
  if (rosters.length) return { proposals, chat, task: 'auto', mentioned }

  // No attachment.
  if (REGISTER.test(text) && /\b(register|enrol+|enroll|import|upload|add)\b/i.test(text) && !SEARCH.test(text)) {
    proposals.push(role === 'instructor'
      ? { type: 'notice', text: 'Attach the class list (CSV, Excel, PDF or Word) with the paper clip and I will read it, match the course and block, and ask you to confirm before anything is registered.', attach: true, path: '/student-monitoring?tab=students', pathLabel: 'Open course students' }
      : { type: 'notice', text: 'Only instructors register class lists. Class lists come from EduSuite through each course’s instructor.' })
    return { proposals, chat: false, task: 'auto', mentioned }
  }
  if (FILE.test(text) && /\b(this|these|my|the)\s+(file|document|material|notes?|handouts?|slides?|pdf|reviewer)s?\b/i.test(text)) {
    proposals.push({ type: 'notice', text: 'Attach the material with the paper clip. I will suggest the course it belongs to, show why, and add it to your knowledge library only after you confirm.', attach: true })
    return { proposals, chat: false, task: 'auto', mentioned }
  }
  if (role === 'instructor' && GENERATE.test(text) && (WEEK.test(text) || COURSEWARE.test(text)) && !REFERENCES.test(text)) {
    const course = mentioned[0] || currentCourse
    if (course) {
      const week = Number(WEEK.exec(text)?.[1]) || null
      proposals.push({ type: 'generate-week', courseCode: course.code, week, request: text })
      return { proposals, chat: false, task: 'auto', mentioned }
    }
  }
  let page = pageFor(text, role, { canSwitchRoles, history })
  if (!page && /\b(?:take|redirect|bring|guide|show)\s+me\s+(?:there|to\s+it)\b|\b(?:open\s+(?:it|that)|go\s+there)\b/i.test(text)) {
    const prior = history.slice().reverse().find(item => /syllabus|courseware|course\s+loading|monitoring|settings/i.test(item.text || item.content || ''))
    if (prior) page = pageFor(`Open ${prior.text || prior.content}`, role)
  }
  if (page) {
    proposals.push(page.denied ? { type: 'notice', text: `${page.label} is not available for your role.` } : { type: GUIDE.test(text) ? 'guide' : 'navigate', path: page.path, label: page.label, ...(page.viewRole ? { viewRole: page.viewRole } : {}) })
    return { proposals, chat: false, task: 'auto', mentioned }
  }
  if (SEARCH.test(text) && !REFERENCES.test(text) && !WEB_REQUEST.test(text)) {
    const query = searchQuery(spelled)
    if (query) proposals.push({ type: 'search', query, fallbackToChat: true })
    return { proposals, chat: !query, task: 'auto', mentioned }
  }
  return { proposals, chat, task: 'auto', mentioned }
}
