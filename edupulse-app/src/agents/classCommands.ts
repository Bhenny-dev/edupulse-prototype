import { codePattern, findCourseMentions } from './operator'
import type { LoadedCourse } from './loadedCourses'
import { numberOf, parseFrame } from './requestFrame'
import { coursewareGeneration } from './workTools'
import { ASSESSMENT_QUESTIONS } from '../lib/assessmentLimits'
import type { DeliveryValues, Entry } from '../utils/classItems'
import { isTeachingMaterial, weekTopics } from '../utils/instructorCourses'
import type { OutlineWeek } from '../utils/outlineSections'
import { ADD_LIMIT, ADD_USUAL, CHANGE_LIMIT, changeList, NOTHING_WRITTEN, type Change, type ItemList } from '../utils/writtenItems'

/** What an instructor asks the chat to do in a class, read before any model is called and without changing anything.
 *  The same sentence always means the same thing; what is missing is asked for, and what cannot be done is said. */
export type ClassCommandName = 'source' | 'settings' | 'announce' | 'add-week' | 'hide' | 'add-items' | 'remove-items' | 'change-items' | 'remove-draft' | 'revise' | 'check' | 'regenerate' | 'generate' | 'deliver'
export type Pick = { classId?: string; itemId?: string }
export type ClassCommand = {
  command: ClassCommandName; course: LoadedCourse
  /** The part of the message this command was read from, and whether another command follows it. */
  request: string; more?: true
  item?: Entry
  /** Positions start at 0. */
  change?: Change; position?: number
  /** How many questions a whole assessment should have once it is written again. */
  count?: number
  /** The request itself, when it says more than which item to add to or to write again. */
  wish?: string
  values?: DeliveryValues
  text?: string; block?: string; topic?: string; week?: number | null
}
export type ClassReading = ClassCommand | { ask: string; choices: { label: string; pick: Pick }[] } | { reason: string; generate?: { classId: string; week: number | null } } | null
export type ClassContext = { classes: LoadedCourse[]; items: Entry[]; openClassId?: string | null; openItemId?: string | null; now: Date; pick?: Pick
  /** Every course Pulse knows, so a course that is not the instructor's is named instead of replaced by the open one. */
  known?: { code: string; title: string }[] }

const COUNT = '\\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve'
const ORDER = '\\d{1,3}(?:st|nd|rd|th)|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|last|final'
const ASSESSMENT = /\b(?:quiz(?:zes)?|assessments?|exam(?:ination)?s?|tests?)\b/i
const MATERIAL = /\b(?:(?:teaching|learning|reading)\s+)?(?:materials?|lessons?|readings?|handouts?|slides)\b/i
const LIST = new RegExp(`\\b(?:questions?|sections?)\\b|\\b(?:slides?|parts?)\\s*(?:no\\.?|number|#)?\\s*\\d|\\b(?:${ORDER})\\s+(?:(?:${COUNT})\\s+)?(?:slides?|parts?)\\b`, 'i')
const WEEK = /\b(?:week|wk)\.?\s*(\d{1,2})\b/i

const POLITE = /^(?:(?:hi|hey|hello|ok(?:ay)?|pulse|please|kindly|now|then|also)[\s,]+|(?:can|could|would|will)\s+you\s+|i\s+(?:want|need|would\s+like)\s+(?:you\s+)?to\s+|i['’]d\s+like\s+(?:you\s+)?to\s+|let['’]?s\s+)+/i
const QUESTION = /^(?:how|what|who|whose|why|when|where|which|is|are|was|were|am|do|does|did|has|have|had|should|will|would|can|could|may)\b/i
const PAGE = /^(?:open|go\s+to|show|take\s+me|bring\s+me|navigate|guide|walk|find|search|look|explain|tell\s+me|summari[sz]e|compare|describe|list|help|read|view|see|check)\b/i

const SOURCE = /^(?:where\s+(?:is|are|was|were|did|do|does)\b.*\bfrom\b|(?:what(?:['’]s|\s+is|\s+are)|show(?:\s+me)?|open|give\s+me|find)\s+the\s+sources?\s+(?:of|for)\b)/i
const FIELDS = { dueAt: /\b(?:deadline|due(?:\s+date)?|closing\s+date)\b/i, releaseAt: /\b(?:release|opening)\s+(?:date|time)\b/i, minutes: /\btime\s+limit\b/i, attempts: /\battempts?\b/i } as const
const SET = /\b(?:set|change|extend|move|update|reset|give|make|put|limit|allow|shorten|reduce|increase|remove|clear|delete)\b/i
const CLEAR = /\b(?:remove|clear|delete|no)\b/i
const ANNOUNCE = /\b(?:announce|(?:post|make|send|write|create|publish)\s+(?:(?:an?|the|new)\s+)*announcement|tell\s+(?:the|my|our)\s+(?:class|students))\b/i
const NEW_WEEK = /\b(?:add|insert)\s+(?:(?:an?|another|one\s+more|the)\s+)?(?:(?:new|extra)\s+)?(?:teaching\s+)?week\b(?:\s*(\d{1,2})\b)?(?!\s+(?:quiz|assessment|exam|test|material|lesson|reading|handout|slides))/i
const HIDE = /\b(?:hide|un-?publish|withdraw|take\s+down)\b|\btake\b.{0,80}\bdown\b|\b(?:remove|take)\b.*\bfrom\s+(?:delivery|(?:the\s+)?(?:class\s+)?stream|(?:the\s+|my\s+)?students)\b/i
const ADD = new RegExp(`\\b(?:add|insert|append|another)\\b|\\b(?:${COUNT}|some)\\s+more\\b`, 'i')
const REMOVE = /\b(?:remove|delete|discard)\b/i
const REWRITE = /\b(?:make|rewrite|correct|fix|simplify|shorten|improve|change|reword|rephrase|revise|edit|update|expand|translate|turn|replace|regenerate|redo)\b/i
const REVISION = /\b(?:prepare|create|make|start)\s+(?:(?:an?|the|new)\s+)*(?:draft\s+)?revision\b/i
const CHECKED = /\bmark\b.*\b(?:checked|reviewed)\b/i
const AGAIN = /\b(?:re-?generate|redo|rewrite|correct|fix|simplify|shorten|improve|reword|rephrase|revise|expand|translate)\b|\bwrite\b(?=.*\bagain\b)|\bmake\b(?!\s+(?:an?|another|me|some)\b)(?=.*\b(?:harder|easier|simpler|shorter|longer|clearer|more\s+(?:difficult|challenging|detailed))\b)/i
const DELIVER = /\b(?:deliver|publish|release)\b/i
/** Where the words that name the item begin, for commands that act on a whole item. */
const VERB: Partial<Record<ClassCommandName, RegExp>> = { hide: /\b(?:hide|un-?publish|withdraw|take(?:\s+down)?|remove)\b/i, 'remove-draft': REMOVE, revise: REVISION, check: /\bmark\b/i, regenerate: AGAIN, deliver: DELIVER }
const NEXT = /(?:\s*[,;.]\s*(?:(?:and|then|also)\s+)*|\s+(?:and|then)\s+(?:(?:then|also|please)\s+)*)(?=(?:set|change|extend|announce|post|tell|add|insert|hide|unpublish|take\s+down|remove|delete|make|rewrite|correct|fix|simplify|shorten|improve|prepare|mark|regenerate|redo|write|deliver|publish|release|generate|create)\b)/gi

/** "Remove the hint from question 3": the question is where the change happens, not what is removed or added. */
const inside = (text: string) => { const list = text.search(LIST); return list > 0 && new RegExp(`\\b(?:to|in|into|for|of|from|on|with)\\s+(?:the\\s+)?(?:(?:${ORDER})\\s+)?$`, 'i').test(text.slice(0, list)) }
/** The words an announcement or a new week will save are never read as a command. */
const before = (text: string) => { const saved = text.match(ANNOUNCE) || text.match(NEW_WEEK); return saved ? text.slice(0, saved.index! + saved[0].length) : text }
const fieldsIn = (text: string) => (Object.keys(FIELDS) as (keyof typeof FIELDS)[]).filter(key => FIELDS[key].test(text) && !(key === 'attempts' && CLEAR.test(text))).sort((a, b) => text.search(FIELDS[a]) - text.search(FIELDS[b]))

function commandOf(message: string): ClassCommandName | null {
  if (SOURCE.test(message)) return 'source'
  const text = before(message), list = LIST.test(text), within = list && inside(text)
  if (!list && SET.test(text) && fieldsIn(text).length) return 'settings'
  if (ANNOUNCE.test(text)) return 'announce'
  if (NEW_WEEK.test(message)) return 'add-week'
  if (HIDE.test(text)) return 'hide'
  if (list && !within && ADD.test(text)) return 'add-items'
  if (list && !within && REMOVE.test(text)) return 'remove-items'
  if (list && (REWRITE.test(text) || within && (ADD.test(text) || REMOVE.test(text)))) return 'change-items'
  if (REMOVE.test(text)) return 'remove-draft'
  if (REVISION.test(text)) return 'revise'
  if (CHECKED.test(text)) return 'check'
  if (AGAIN.test(text)) return 'regenerate'
  if (coursewareGeneration(text)) return 'generate'
  return DELIVER.test(text) ? 'deliver' : null
}

/** One command at a time: the first one, and whether another follows. "Make it harder and shorten it" stays one change. */
function firstCommand(message: string): { request: string; command: ClassCommandName; more: boolean } | null {
  for (const split of message.matchAll(NEXT)) {
    const head = message.slice(0, split.index), rest = message.slice(split.index + split[0].length), command = commandOf(head), next = commandOf(rest)
    if (command === 'announce' || command === 'add-week' && /\b(?:about|on)\b/i.test(head)) break
    if (!command || !next || command === 'settings' && next === 'settings') continue
    if (next === 'regenerate' && !ASSESSMENT.test(rest) && !MATERIAL.test(rest) && ['add-items', 'change-items', 'regenerate', 'generate'].includes(command)) continue
    return { request: head, command, more: true }
  }
  const command = commandOf(message)
  return command && { request: message, command, more: false }
}

function clean(message: string) {
  const text = message.replace(/\s+/g, ' ').trim().replace(POLITE, '')
  return !text || text.length > 1500 || !SOURCE.test(text) && (QUESTION.test(text) || PAGE.test(text)) ? '' : text
}

/** The command a message asks for, before its class and item are looked up. */
export const classCommandIn = (message: string) => { const text = clean(message); return text ? firstCommand(text)?.command ?? null : null }
/** Whether a message names an assessment or a teaching material. */
export const namesClassItem = (message: string) => ASSESSMENT.test(message) || MATERIAL.test(message)

/** Whether a message asks for a class command, for views that cannot run one. Nothing is looked up. Rewording a teaching
 *  material can be a request to study it, so only an assessment, or the words regenerate and redo, count there. */
export function namesClassCommand(message: string) {
  const text = clean(message), first = text && !/\bpractice\b/i.test(text) && firstCommand(text)
  if (!first || first.command === 'source' || first.command === 'generate') return false
  if (first.command === 'announce' || first.command === 'add-week') return true
  if (first.command === 'regenerate' || first.command === 'change-items') return ASSESSMENT.test(first.request) || /\b(?:re-?generate|redo)\b/i.test(first.request) && MATERIAL.test(first.request)
  return ASSESSMENT.test(first.request) || MATERIAL.test(first.request)
}

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const named = (course: { code: string }) => `\\b${codePattern(course.code).source.replace('(?:^|[^a-z0-9])', '')}`
const sentence = (text: string) => { const words = text.trim(); return words.charAt(0).toUpperCase() + words.slice(1) }
const listed = (names: string[]) => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
const SMALL = new Set('the this that these those it its s my our your a an of for in to from on with at by and or new old draft drafts checked reviewed latest current whole entire full generated ai made published delivered hidden saved teaching learning reading course class classes everyone students student all every each block blocks weekly please now again as down delivery stream today one so where is are was were did do does come came source sources taken'.split(' '))
/** What is said about the look of an item when it is written again: "fix the typos in the quiz". */
const LOOK = new Set('words wording language grammar spelling typos errors mistakes sentences style tone level difficulty facts examples text content harder easier simpler shorter longer clearer more difficult challenging detailed'.split(' '))
/** Words that only say which command it is: "add 5 more questions", "write it again with 20 questions". */
const PLAIN = new RegExp(`^(?:add|insert|append|another|more|some|extra|regenerate|generate|redo|re|write|rewrite|questions?|sections?|slides?|parts?|${COUNT})$`, 'i')
const words = (text: string) => text.toLowerCase().match(/[a-z0-9]+/g) || []
/** The words left once courses, blocks, weeks and ordinary words are taken out: what else the sentence says about the item. */
const remaining = (text: string, classes: { code: string; title: string }[], also?: Set<string>) => words(classes.reduce((rest, course) => rest.replace(new RegExp(named(course), 'gi'), ' ').replace(new RegExp(escaped(course.title), 'gi'), ' '), text).replace(/\bblock\s+[\w-]+/gi, ' ').replace(new RegExp(WEEK.source, 'gi'), ' ')).filter(word => !SMALL.has(word) && !also?.has(word))

const MONTH = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?'
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const WHICH_DATE = 'Which date do you mean? For example, January 20 at 5 PM.', PASSED = 'That date has passed. Which date do you mean?'
/** A date and an optional time in the time zone of this device. Without a year it is the next such date. */
function readMoment(text: string, now: Date, kind: 'dueAt' | 'releaseAt'): { at: Date } | { problem: string } | null {
  if (kind === 'releaseAt' && /\bnow\b/i.test(text)) return { at: new Date(now) }
  let year: number | undefined, month = 0, day = 0, rest = text, repeats: 'year' | 'week' | null = null
  const take = (pattern: string) => { const match = text.match(new RegExp(pattern, 'i')); if (match) rest = text.replace(match[0], ' '); return match }
  const calendar = (offset: number) => { const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset); year = date.getFullYear(); month = date.getMonth(); day = date.getDate() }
  let match = take('\\b(\\d{4})-(\\d{2})-(\\d{2})\\b'), name = 1
  if (match) [year, month, day] = [Number(match[1]), Number(match[2]) - 1, Number(match[3])]
  else {
    match = take(`\\b(${MONTH})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?![\\d:])(?:,?\\s+(\\d{4})\\b)?`)
    if (!match) { name = 2; match = take(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH})\\b\\.?(?:,?\\s+(\\d{4})\\b)?`) }
    if (match) { month = MONTHS.indexOf(match[name]!.slice(0, 3).toLowerCase()); day = Number(match[3 - name]); year = match[3] ? Number(match[3]) : now.getFullYear(); if (!match[3]) repeats = 'year' }
    else if ((match = take('\\b(?:today|tonight)\\b'))) calendar(0)
    else if ((match = take('\\btomorrow\\b'))) calendar(1)
    else if ((match = take(`\\b(${DAYS.join('|')})\\b`))) { calendar((DAYS.indexOf(match[1]!.toLowerCase()) - now.getDay() + 7) % 7); repeats = 'week' }
    else return null
  }
  let hour = kind === 'dueAt' ? 23 : 8, minute = kind === 'dueAt' ? 59 : 0, timed = true
  const half = rest.match(/\b(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\b/i), plain = rest.match(/\b(\d{1,2}):(\d{2})\b/) || rest.match(/\bat\s+(\d{1,2})\b/i)
  if (half) [hour, minute] = [Number(half[1]) % 12 + (/p/i.test(half[3]!) ? 12 : 0), Number(half[2] || 0)]
  else if (/\bnoon\b/i.test(rest)) [hour, minute] = [12, 0]
  else if (/\bmidnight\b/i.test(rest)) [hour, minute] = [23, 59]
  else if (plain) {
    [hour, minute] = [Number(plain[1]), Number(plain[2] || 0)]
    if (hour > 0 && hour < 13) { const clock = `${hour}${plain[2] ? `:${plain[2]}` : ''}`; return { problem: `Is that ${clock} AM or ${clock} PM?` } }
  } else timed = false
  const moment = (y: number, d = day) => new Date(y, month, d, hour, minute)
  let at = moment(year!)
  if (day < 1 || hour > 23 || minute > 59 || Number(half?.[1]) > 12 || at.getMonth() !== month && !repeats) return { problem: WHICH_DATE }
  if (at <= now && repeats === 'week') at = moment(year!, day + 7)
  if (at <= now && repeats === 'year') at = moment(year! + 1)
  if (repeats !== 'week' && at.getMonth() !== month) return { problem: WHICH_DATE }
  if (at > now) return { at }
  return kind === 'releaseAt' && !timed && at.toDateString() === now.toDateString() ? { at: new Date(now) } : { problem: PASSED }
}

const amount = (word: string) => /^an?$/i.test(word) ? 1 : numberOf(word)
function readSettings(request: string, item: Entry, now: Date): { values: DeliveryValues } | { reason: string } {
  const text = request.replace(new RegExp(WEEK.source, 'gi'), ' '), fields = fieldsIn(text), values: DeliveryValues = {}
  for (const [index, key] of fields.entries()) {
    const own = text.slice(text.search(FIELDS[key]), index + 1 < fields.length ? text.search(FIELDS[fields[index + 1]!]) : undefined)
    const clears = CLEAR.test(text.slice(0, text.search(FIELDS[key]))), by = own.match(new RegExp(`\\b(?:by|for|another)\\s+(${COUNT}|an?)\\s+(minute|hour|day|week)s?\\b`, 'i'))
    if (key === 'dueAt' || key === 'releaseAt') {
      if (clears) { values[key] = null; continue }
      if (by) {
        if (!item[key]) return { reason: `This item has no ${key === 'dueAt' ? 'due' : 'release'} date yet. Name one, for example January 20 at 5 PM.` }
        const at = new Date(item[key]), unit = by[2]!.toLowerCase(), count = amount(by[1]!)
        if (unit === 'day' || unit === 'week') at.setDate(at.getDate() + count * (unit === 'week' ? 7 : 1)); else at.setTime(at.getTime() + count * (unit === 'hour' ? 3_600_000 : 60_000))
        if (at <= now) return { reason: PASSED }
        values[key] = at.toISOString(); continue
      }
      const moment = readMoment(own, now, key) || (fields.length === 1 ? readMoment(text, now, key) : null)
      if (!moment) return { reason: WHICH_DATE }
      if ('problem' in moment) return { reason: moment.problem }
      values[key] = moment.at.toISOString(); continue
    }
    if (item.type !== 'assessment' || item.content.fileAssessment) return { reason: 'Only an assessment with written questions has a time limit and attempts.' }
    if (key === 'attempts') {
      const count = text.match(new RegExp(`\\b(${COUNT})\\s+attempts?\\b`, 'i')) || own.match(new RegExp(`\\b(?:to|at)\\s+(${COUNT})\\b`, 'i'))
      if (!count || amount(count[1]!) < 1 || amount(count[1]!) > 3) return { reason: 'Attempts can be 1 to 3.' }
      values.attempts = amount(count[1]!); continue
    }
    const length = `\\b(${COUNT}|an?)[\\s-]*(minute|min|hour|hr)s?\\b`, said = own.match(new RegExp(length, 'i')) || text.match(new RegExp(length, 'i')), bare = own.match(/\bto\s+(\d{1,4})\b/i)
    let minutes = clears ? 0 : said ? amount(said[1]!) * (/^h/i.test(said[2]!) ? 60 : 1) : bare ? Number(bare[1]) : NaN
    if (by && !clears) minutes = (item.content.assessmentPolicy?.durationSeconds || 0) / 60 + minutes * (/\b(?:shorten|reduce)\b/i.test(text) ? -1 : 1)
    if (!(minutes >= 0 && minutes <= 120)) return { reason: 'A time limit can be 0 to 120 minutes.' }
    values.minutes = minutes
  }
  return { values }
}

/** The words an announcement saves: after "that" or a colon, else after the class it is for. */
function announcement(request: string, course: LoadedCourse): { text: string; block?: string } | { reason: string } {
  const found = request.match(ANNOUNCE)!, rest = request.slice(found.index! + found[0].length), marker = rest.match(/\s*:(?!\d)\s*|\s+that\s+/i)
  const marked = marker && !remaining(rest.slice(0, marker.index), [course]).length, code = `(?:${named(course)}|${escaped(course.title)})`
  const place = marked ? null : rest.match(new RegExp(`^\\s*(?:to|for|in)\\s+(?:(?:the|my|our|all)\\s+)*(?:${code}|class|students|everyone)?(?:[\\s,]*block\\s+[\\w-]+)?[\\s,]*`, 'i'))
  const end = marked ? null : rest.match(new RegExp(`\\s+(?:to|for|in)\\s+${code}(?:[\\s,]*block\\s+[\\w-]+)?[\\s.!]*$`, 'i'))
  const said = marked ? rest.slice(marker!.index! + marker![0].length) : rest.slice(place?.[0].length || 0, end && end.index! >= (place?.[0].length || 0) ? end.index : undefined).replace(/^\s*(?:saying|about|to\s+say)\s+/i, '')
  const asked = (marked ? rest.slice(0, marker!.index) : `${place?.[0] || ''} ${end?.[0] || ''}`).match(/\bblock\s+(?!sections?\b)([\w-]+)/i)?.[1]
  if (!asked) return { text: sentence(said) }
  const exact = course.blocks.filter(block => block.toLowerCase() === asked.toLowerCase()), blocks = exact.length ? exact : course.blocks.filter(block => new RegExp(`[\\d-]${escaped(asked)}$`, 'i').test(block))
  if (blocks.length !== 1) return { reason: course.blocks.length ? `${course.code} has no block ${asked.toUpperCase()}. Its ${course.blocks.length === 1 ? 'block is' : 'blocks are'} ${listed(course.blocks)}.` : `${course.code} has no block ${asked.toUpperCase()}.` }
  return { text: sentence(said), block: blocks[0] }
}

const titleOf = (item: Entry) => String(item.content.title || item.title || 'Untitled')
const outlineOf = (course: LoadedCourse) => (course.syllabus as { courseOutline?: OutlineWeek[] } | null)?.courseOutline || []
const topicOf = (item: Entry, course: LoadedCourse) => { const row = outlineOf(course).find(week => week.week === item.week); return row ? weekTopics(row).find(topic => topic.id === item.content.courseTopicId)?.title || '' : '' }

export function readClassCommand(message: string, { classes, items, openClassId, openItemId, now, pick = {}, known = [] }: ClassContext): ClassReading {
  const text = clean(message), first = text && classes.length ? firstCommand(text) : null
  if (!first) return null
  const { request } = first, extra = { request, ...(first.more ? { more: true as const } : {}) }
  const { command } = first
  const head = command === 'announce' ? before(request) + (request.slice(before(request).length).match(/^.*?(?=:(?!\d)|\bthat\b|$)/i)?.[0] || '') : request
  const askClass = (choices: LoadedCourse[]): ClassReading => ({ ask: 'Which class?', choices: choices.map(course => ({ label: `${course.code} · ${course.title}`, pick: { classId: course.id } })) })
  const mentioned = findCourseMentions(head, classes) as unknown as LoadedCourse[]
  if (!mentioned.length) {
    const other = findCourseMentions(head, known)[0]?.code || head.match(/\b[A-Z]{2,5}[ -]?\d{3}[A-Z]?\b/)?.[0]
    if (other) return { reason: `${other} is not one of your classes this semester.` }
  }
  const picked = classes.find(course => course.id === pick.classId), open = classes.find(course => course.id === openClassId)
  const choices = picked ? [picked] : mentioned.length ? mentioned : open ? [open] : classes
  const course = choices.length === 1 ? choices[0]! : null, week = Number(request.match(WEEK)?.[1]) || null
  const unplanned = (of: LoadedCourse): ClassReading => ({ reason: `${of.code} has no approved syllabus yet, so it has no content.` })

  if (command === 'generate') return course ? { command, course, week, ...extra } : week || mentioned.length ? askClass(choices) : null
  if (command === 'announce') {
    if (!course) return askClass(choices)
    const said = announcement(request, course)
    return 'reason' in said ? said : { command, course, ...said, ...extra }
  }
  if (command === 'add-week') {
    if (!course) return askClass(choices)
    if (!course.syllabus) return unplanned(course)
    const found = request.match(NEW_WEEK)!, topic = request.slice(found.index! + found[0].length).match(/\b(?:about|on|covering)\s+(.+)$/i)?.[1] || ''
    return { command, course, topic: sentence(topic.replace(new RegExp(`\\s+(?:to|for|in)\\s+${named(course)}\\s*[.!]?$`, 'i'), '').replace(/[.!]$/, '')), ...(found[1] ? { week: Number(found[1]) } : {}), ...extra }
  }

  // The item: its kind, then its week, then the words of its topic or title. "This quiz" is the open one.
  const list: ItemList | null = !LIST.test(request) ? null : /question/i.test(request.match(LIST)![0]) ? 'questions' : 'sections'
  const quiz = ASSESSMENT.test(request), material = MATERIAL.test(request), byList = list && (quiz === material)
  const type = byList ? (list === 'questions' ? 'assessment' : 'material') : quiz === material ? null : quiz ? 'assessment' : 'material'
  const verb = VERB[command], verbAt = verb ? request.match(verb) : null, from = verbAt ? verbAt.index! + verbAt[0].length : 0
  const noun = [ASSESSMENT, MATERIAL].map(pattern => request.slice(from).search(pattern)).filter(at => at >= 0).sort((a, b) => a - b)[0]
  // "Hide the answers of the quiz" is not about hiding the quiz: only words that name an item may stand before it.
  const said = verb || command === 'source' && !list && !quiz && !material ? remaining(request.slice(from, noun === undefined ? undefined : from + noun), classes, command === 'regenerate' ? LOOK : undefined) : []
  const saved = items.filter(item => item.content && (item.type === 'assessment' || isTeachingMaterial(item as never)))
  const isType = (item: Entry) => !type || (type === 'assessment') === (item.type === 'assessment')
  const classOf = (item: Entry) => classes.find(entry => entry.syllabus?.id === item.syllabusId)
  const openItem = saved.find(item => item.id === openItemId), pointed = quiz || material || list || command === 'settings' || command !== 'regenerate' && /\b(?:this|it)\b/i.test(request)
  let item = saved.find(entry => entry.id === pick.itemId)
  if (!item && openItem && pointed && !said.length && isType(openItem) && (!week || openItem.week === week) && (!mentioned.length || mentioned.includes(classOf(openItem)!))) item = openItem
  let owner = item ? classOf(item) : course
  if (!item) {
    if (!quiz && !material && !week && !said.length && !(open && (list || command === 'settings'))) return null
    // "Remove week 3" is about the teaching plan, and "make it shorter" can be about the last answer of the chat.
    if (!quiz && !material && (command === 'remove-draft' && !said.length || command === 'regenerate' && !week)) return null
    const text = (entry: Entry) => new Set(words(`${titleOf(entry)} ${topicOf(entry, classOf(entry)!)}`))
    const inClasses = saved.filter(entry => choices.some(choice => choice.syllabus && choice.syllabus.id === entry.syllabusId) && isType(entry) && (!week || entry.week === week))
    let found = said.length ? inClasses.filter(entry => said.every(word => text(entry).has(word))) : inClasses
    if (said.length && !found.length) return null
    if (!owner) {
      const holding = said.length ? choices.filter(choice => found.some(entry => entry.syllabusId === choice.syllabus?.id)) : choices
      if (holding.length !== 1) return askClass(holding)
      owner = holding[0]!
    }
    if (!owner.syllabus) return unplanned(owner)
    if (week && outlineOf(owner).length && !outlineOf(owner).some(row => row.week === week)) return { reason: `The teaching plan of ${owner.code} has no week ${week}.` }
    if (!found.length) return { reason: `${owner.code}${week ? ` week ${week}` : ''} has no ${type === 'assessment' ? 'assessment' : type ? 'teaching material' : 'content'} yet.`, generate: { classId: owner.id, week } }
    if (found.length > 1) {
      // A title said in full settles it, also when another title starts with the same words. "Quiz" alone is not a name.
      const spoken = ` ${words(request).join(' ')} `, whole = found.filter(entry => { const own = words(titleOf(entry)); return own.some(word => !ASSESSMENT.test(word) && !MATERIAL.test(word)) && spoken.includes(` ${own.join(' ')} `) })
      if (whole.length) { const longest = Math.max(...whole.map(entry => titleOf(entry).length)); found = whole.filter(entry => titleOf(entry).length === longest) }
    }
    if (found.length > 1) {
      const hints = remaining(request, classes).filter(word => !ASSESSMENT.test(word) && !MATERIAL.test(word)), score = (entry: Entry) => { const own = text(entry); return new Set(hints.filter(word => own.has(word))).size }, best = Math.max(...found.map(score))
      if (best) found = found.filter(entry => score(entry) === best)
    }
    if (found.length > 1) return { ask: 'Which one?', choices: found.slice(0, 8).map(entry => ({ label: `${titleOf(entry)} · Week ${entry.week}`, pick: { classId: owner!.id, itemId: entry.id } })) }
    item = found[0]!
  }
  if (!owner) return null
  const base = { course: owner, item, ...extra }

  if (command === 'settings') {
    const read = readSettings(findCourseMentions(request, classes).reduce((rest, entry) => rest.replace(new RegExp(named(entry), 'gi'), ' '), request), item, now)
    return 'reason' in read ? read : { command, ...base, values: read.values }
  }
  if (command === 'deliver') {
    const moment = readMoment(request, now, 'releaseAt')
    if (moment && 'at' in moment && moment.at.toDateString() !== now.toDateString()) return { reason: `Set the release date first, for example “Set the release date of the ${owner.code} week ${item.week} ${item.type === 'assessment' ? 'quiz' : 'material'} to ${moment.at.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}”. Then deliver it.` }
    return { command, ...base }
  }
  if (!['source', 'add-items', 'remove-items', 'change-items', 'regenerate'].includes(command)) return { command, ...base }

  const written = changeList(item.content), editor = { kind: 'content' as const, data: item.content }, plain = (reason: string) => command === 'source' ? reason.replace(' Nothing changed.', '') : reason
  if (!written) return { reason: command === 'source' ? 'This item is an uploaded file, so no passage was recorded for it.' : NOTHING_WRITTEN }
  if (list && list !== written) return { reason: plain(written === 'sections' ? 'A teaching material has sections, not questions. Nothing changed.' : 'An assessment has questions, not sections. Nothing changed.') }
  const asked = /\b(?:re-?generate|redo|rewrite|write|make|change|turn)\b/i.test(request) && request.match(/\b(\d{1,3})\s+(?:[a-z-]+\s+){0,2}questions?\b/i)
  const wish = remaining(request, classes).some(word => !PLAIN.test(word) && !ASSESSMENT.test(word) && !MATERIAL.test(word) && !new Set(words(titleOf(item!))).has(word)) ? { wish: request } : {}
  const whole = (): ClassReading => {
    const count = written === 'questions' && asked ? Number(asked[1]) : undefined
    if (count !== undefined && (count < ASSESSMENT_QUESTIONS.min || count > ASSESSMENT_QUESTIONS.max)) return { reason: `An assessment can have ${ASSESSMENT_QUESTIONS.min} to ${ASSESSMENT_QUESTIONS.max} questions. Nothing changed.` }
    return { command: 'regenerate', ...base, ...wish, ...(count === undefined ? {} : { count }) }
  }
  if (!list) return command === 'regenerate' ? whole() : { command, ...base }
  const lead = { 'add-items': 'Add', 'remove-items': 'Remove' }[command as string] || 'Change'
  const read = parseFrame(`${lead} ${request}`, editor, undefined, { added: ADD_LIMIT[written], rewritten: Infinity })
  if (read && 'clarification' in read) return { reason: plain(read.clarification) }
  const frame = read && 'frame' in read ? read.frame : null, targets = frame?.targets || []
  if (command === 'source') return { command, ...base, ...(targets.length ? { position: targets[0] } : {}) }
  if (command === 'add-items' && frame) {
    const count = frame.count === 1 && /\bquestions\b/i.test(request) && !/\b(?:1|one)\b/i.test(request) ? ADD_USUAL.questions : frame.count
    return { command, ...base, ...wish, change: { command: 'add', targets: [], count, ...(written === 'sections' ? { insertAt: frame.insertAt } : {}) } }
  }
  if (command === 'remove-items' && targets.length) return { command, ...base, change: { command: 'remove', targets } }
  if (command === 'change-items' && targets.length <= CHANGE_LIMIT[written] && targets.length) return { command, ...base, change: { command: 'rewrite', targets, ...(frame!.part ? { part: frame!.part } : {}) } }
  // Every question, or none named, is the whole item written again.
  return targets.length && targets.length < item.content[written].length ? { reason: `Change at most ${CHANGE_LIMIT[written]} ${written} at a time. Nothing changed.` } : whole()
}
