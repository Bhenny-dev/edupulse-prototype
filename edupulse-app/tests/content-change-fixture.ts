import { passageKey } from '../src/lib/rag/draftPassages.js'

/** One topic with a lesson and a quiz written from it, as two saved items of one synthetic syllabus. */
const QUOTE = 'A while loop checks its condition before every pass.', REFERENCE = 'https://example.test/loops'
const question = (n: number) => ({ id: `q${n}`, text: `Question ${n}?`, type: 'multiple_choice', options: ['A', 'B', 'C', 'D'].map(label => ({ label, text: `${label} ${n}` })), correctIndex: 0, explanation: `Because ${n}.`, topic: 'Loops' })
const questions = [1, 2, 3, 4].map(question)
const sections = [{ heading: 'While', body: `${QUOTE} The body may never run.` }, { heading: 'Do-while', body: 'A do-while loop checks its condition after the body.' }]
const passages = (items: Parameters<typeof passageKey>[0][]) => items.map(item => ({ key: passageKey(item), title: 'Loops', location: 'While', quote: QUOTE, before: '', after: '' }))
const saved = {
  lesson: { syllabusId: 's1', week: 1, type: 'material', status: 'draft', title: 'Loops', content: { title: 'Loops', courseTopicId: 't1', sections, ai: { requestId: 'r1', passages: passages(sections) } } },
  quiz: { syllabusId: 's1', week: 1, type: 'assessment', status: 'draft', title: 'Loops quiz', releaseAt: '2027-01-08T00:00:00.000Z',
    content: { title: 'Loops quiz', courseTopicId: 't1', totalPoints: 4, coverage: { materialIds: ['lesson'] }, assessmentPolicy: { attempts: 2, durationSeconds: 900 }, questions, ai: { requestId: 'r2', answerKey: { status: 'differs' }, passages: passages(questions) } } },
}
const syllabus = { id: 's1', status: 'active', courseOutline: [{ week: 1, sections: [{ id: 't1', title: 'Loops', contents: ['While loops', 'Do-while loops'], ilos: 'Trace a loop' }] }], references: [{ title: 'Loop notes', url: REFERENCE }] }
export const deliverableWeeks = {
  QUOTE, REFERENCE, syllabus,
  workspace: () => structuredClone({ syllabi: [syllabus], content: saved as Record<string, any> }),
  entry: (value: { content: Record<string, any> }, id: string) => ({ id, ...structuredClone(value.content[id]) }),
  finished: new Map([[1, { week: 1, block: 'A', since: '2026-12-14T00:00:00.000Z', next: 2 }]]),
}
