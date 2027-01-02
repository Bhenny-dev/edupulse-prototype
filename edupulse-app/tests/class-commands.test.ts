import test from 'node:test'
import assert from 'node:assert/strict'
import { namesClassCommand, readClassCommand } from '../src/agents/classCommands.js'


const now = new Date(2026, 11, 30, 10, 0)
const at = (year: number, month: number, day: number, hour: number, minute = 0) => new Date(year, month - 1, day, hour, minute).toISOString()
const questions = (count: number) => Array.from({ length: count }, (_, index) => ({ id: `q${index + 1}`, type: 'true_false', text: `Statement ${index + 1}`, options: ['True', 'False'], correctIndex: 0 }))
const sections = (count: number) => Array.from({ length: count }, (_, index) => ({ heading: `Part ${index + 1}`, body: `Text ${index + 1}` }))
const outline = [[1, 'Variables'], [2, 'Functions'], [3, 'File handling'], [4, 'Recursion']].map(([week, topic]) => ({ week, contents: [topic], ilos: `Explain ${topic}`, activities: 'Practice', assessments: 'Quiz' }))
const klass = (code: string, title: string, id: string | null, blocks = ['A', 'B']) => ({ id: `${code}~2026-2027~2nd Semester`, code, title, units: '3', year: '2', semester: '2nd Semester', academicYear: '2026-2027', blocks, courseIds: [], syllabus: id ? { id, courseCode: code, courseOutline: outline } : null })
const it204 = klass('IT 204', 'Information Management', 's204'), it103 = klass('IT 103', 'Quantitative Methods', 's103', ['A']), it201 = klass('IT 201', 'Platform Technologies', null)
const item = (id: string, syllabusId: string, week: number, type: string, title: string, content: Record<string, unknown>, status = 'draft') => ({ id, syllabusId, week, type, status, content: { title, ...content } })
const items = [
  item('m2', 's204', 2, 'material', 'Functions lesson', { sections: sections(3) }),
  item('q2', 's204', 2, 'assessment', 'Functions quiz', { questions: questions(6) }),
  item('m1', 's204', 1, 'material', 'Naming values', { sections: sections(2) }, 'published'),
  item('q1a', 's204', 1, 'assessment', 'Variables check', { questions: questions(60) }, 'published'),
  item('q1b', 's204', 1, 'assessment', 'Assignment drill', { questions: questions(4) }),
  item('f3', 's204', 3, 'material', 'Course pack', { sections: [{ heading: 'File', body: 'Open the attached files.' }] }),
  item('p2', 's103', 2, 'assessment', 'Sampling quiz', { questions: questions(5) }),
]
const dated = (id: string, dates: Record<string, unknown>) => items.map(entry => entry.id === id ? { ...entry, ...dates } : entry)
type Options = Partial<Parameters<typeof readClassCommand>[1]>
const read = (message: string, options: Options = {}) => readClassCommand(message, { classes: [it204, it103] as never, items: items as never, now, ...options })
/** The parts a card needs, without the whole records. */
const seen = (message: string, options: Options = {}) => {
  const result = read(message, options) as Record<string, any> | null
  if (!result || !('command' in result)) return result
  const { command, course, item: entry, change, position, values, text, block, topic, week, more } = result
  return Object.fromEntries(Object.entries({ command, course: course.code, item: entry?.id, change, position, values, text, block, topic, week, more }).filter(([, value]) => value !== undefined))
}

test('the fourteen sentences of the plan are read as written', () => {
  const table: [string, unknown][] = [
    ['Generate week 2 for IT 204', { command: 'generate', course: 'IT 204', week: 2 }],
    ['Mark the IT 204 week 2 quiz checked', { command: 'check', course: 'IT 204', item: 'q2' }],
    ['Deliver the IT 204 week 2 material', { command: 'deliver', course: 'IT 204', item: 'm2' }],
    ['Publish the IT 204 week 2 quiz', { command: 'deliver', course: 'IT 204', item: 'q2' }],
    ['Hide the IT 204 week 2 quiz', { command: 'hide', course: 'IT 204', item: 'q2' }],
    ['Set the deadline of the IT 204 week 2 quiz to January 20 at 5 PM', { command: 'settings', course: 'IT 204', item: 'q2', values: { dueAt: at(2027, 1, 20, 17) } }],
    ['Regenerate the IT 204 week 2 material', { command: 'regenerate', course: 'IT 204', item: 'm2' }],
    ['Add 5 questions to the IT 204 week 2 quiz', { command: 'add-items', course: 'IT 204', item: 'q2', change: { command: 'add', targets: [], count: 5 } }],
    ['Announce to IT 204 block A that our next meeting is online', { command: 'announce', course: 'IT 204', block: 'A', text: 'Our next meeting is online' }],
    ['Add a week to IT 204 about file handling', { command: 'add-week', course: 'IT 204', topic: 'File handling' }],
    ['Make question 3 of the IT 204 week 2 quiz harder', { command: 'change-items', course: 'IT 204', item: 'q2', change: { command: 'rewrite', targets: [2] } }],
    ['Rewrite section 2 of the IT 204 week 2 material in simpler words', { command: 'change-items', course: 'IT 204', item: 'm2', change: { command: 'rewrite', targets: [1] } }],
    ['Correct question 5 of the IT 204 week 2 quiz', { command: 'change-items', course: 'IT 204', item: 'q2', change: { command: 'rewrite', targets: [4] } }],
    ['Where is question 3 of the IT 204 week 2 quiz from?', { command: 'source', course: 'IT 204', item: 'q2', position: 2 }],
  ]
  for (const [message, expected] of table) assert.deepEqual(seen(message), expected, message)
})

test('other ways to say the same thing reach the same command', () => {
  const table: [string, string, string | undefined][] = [
    ['Please mark the it204 week 2 quiz as checked', 'check', 'q2'],
    ['Can you publish the IT 204 week 2 quiz?', 'deliver', 'q2'],
    ['Release the Functions quiz to IT 204', 'deliver', 'q2'],
    ['Deliver the Functions lesson', 'deliver', 'm2'],
    ['Unpublish the IT 204 Variables check quiz', 'hide', 'q1a'],
    ['Take down the IT 204 week 1 lesson', 'hide', 'm1'],
    ['Remove the IT 204 week 2 quiz from delivery', 'hide', 'q2'],
    ['Delete the IT 204 week 2 assessment', 'remove-draft', 'q2'],
    ['Prepare a revision of the IT 204 week 1 material', 'revise', 'm1'],
    ['Prepare a draft revision of the IT 204 week 1 material', 'revise', 'm1'],
    ['Write the IT 204 week 2 lesson again', 'regenerate', 'm2'],
    ['Make the IT 204 week 2 quiz easier', 'regenerate', 'q2'],
    ['Simplify the IT 204 week 2 handout', 'regenerate', 'm2'],
    ['Improve the Information Management week 2 material', 'regenerate', 'm2'],
    ['What is the source of section 2 of the IT 204 week 2 material?', 'source', 'm2'],
    ['Where did the IT 204 week 2 quiz come from?', 'source', 'q2'],
  ]
  for (const [message, command, id] of table) { const result = seen(message) as Record<string, unknown>; assert.deepEqual([result?.command, result?.item], [command, id], `${message}: ${JSON.stringify(result)}`) }
})

test('questions and sections are found by number, order and range', () => {
  const change = (message: string, options?: Options) => (seen(message, options) as Record<string, any>)
  assert.deepEqual(change('Remove question 2 from the IT 204 week 2 quiz').change, { command: 'remove', targets: [1] })
  assert.deepEqual(change('Delete the last two questions of the IT 204 week 2 quiz').change, { command: 'remove', targets: [4, 5] })
  assert.deepEqual(change('Rewrite questions 3 to 5 of the IT 204 week 2 quiz').change, { command: 'rewrite', targets: [2, 3, 4] })
  assert.deepEqual(change('Improve the explanation of question 2 in the IT 204 week 2 quiz').change, { command: 'rewrite', targets: [1], part: 'explanation' })
  assert.deepEqual(change('Add a section after section 1 of the IT 204 week 2 material about scope').change, { command: 'add', targets: [], count: 1, insertAt: 1 })
  assert.deepEqual(change('Give me 10 more questions for the IT 204 week 2 quiz').change, { command: 'add', targets: [], count: 10 })
  assert.equal(change('Where is the third question of the IT 204 week 2 quiz from?').position, 2)
  assert.equal(change('Where is the last question of the IT 204 week 2 quiz from?').position, 5)
  assert.equal(change('Where is the IT 204 week 2 quiz from?').position, undefined, 'without a number the whole item is meant')
  // Something inside a question is a change to that question, never its removal, and never a new question.
  assert.deepEqual(change('Remove the hint from question 3 of the IT 204 week 2 quiz').change, { command: 'rewrite', targets: [2] })
  assert.deepEqual(change('Add an example to question 3 of the IT 204 week 2 quiz').change, { command: 'rewrite', targets: [2] })
  // Every question of a long list is the whole item again.
  assert.equal(change('Make all questions of the IT 204 Variables check quiz harder').command, 'regenerate')
})

test('writing an item again can name the number of questions, and extra words go along as the wish', () => {
  const again = (message: string) => { const { command, count, wish, reason } = read(message) as Record<string, any>; return reason || [command, count, wish] }
  assert.deepEqual(again('Regenerate the IT 204 week 2 quiz with 20 questions'), ['regenerate', 20, undefined])
  assert.deepEqual(again('Write the IT 204 week 2 quiz again as 12 new questions'), ['regenerate', 12, undefined])
  assert.deepEqual(again('Regenerate the IT 204 week 2 material'), ['regenerate', undefined, undefined])
  assert.deepEqual(again('Regenerate the IT 204 week 2 quiz with 10 questions about recursion'), ['regenerate', 10, 'Regenerate the IT 204 week 2 quiz with 10 questions about recursion'])
  assert.equal(again('Rewrite the IT 204 week 2 quiz with 2 questions'), 'An assessment can have 3 to 200 questions. Nothing changed.')
  assert.deepEqual(again('Rewrite questions 2 and 3 of the IT 204 week 2 quiz'), ['change-items', undefined, undefined], 'positions are not a number of questions')
  assert.deepEqual(again('Add 5 questions to the IT 204 week 2 quiz'), ['add-items', undefined, undefined])
  assert.deepEqual(again('Add 5 hard questions about loops to the IT 204 week 2 quiz'), ['add-items', undefined, 'Add 5 hard questions about loops to the IT 204 week 2 quiz'])
})

test('the open class and the open item stand in for what the sentence leaves out', () => {
  const inClass = { openClassId: it204.id }
  assert.deepEqual(seen('Publish the week 2 quiz', inClass), { command: 'deliver', course: 'IT 204', item: 'q2' })
  assert.deepEqual(seen('Publish the IT 103 week 2 quiz', inClass), { command: 'deliver', course: 'IT 103', item: 'p2' }, 'a named course wins over the open one')
  assert.deepEqual(seen('Hide this quiz', { openItemId: 'q1a' }), { command: 'hide', course: 'IT 204', item: 'q1a' })
  assert.deepEqual(seen('Mark this checked', { openItemId: 'q2' }), { command: 'check', course: 'IT 204', item: 'q2' })
  assert.deepEqual(seen('Make question 2 easier', { openItemId: 'q2' }), { command: 'change-items', course: 'IT 204', item: 'q2', change: { command: 'rewrite', targets: [1] } })
  assert.deepEqual(seen('Where is question 1 from?', { openItemId: 'q2' }), { command: 'source', course: 'IT 204', item: 'q2', position: 0 })
  assert.equal((seen('Publish the week 1 material', { ...inClass, openItemId: 'q2' }) as Record<string, unknown>).item, 'm1', 'another week is not the open item')
  assert.deepEqual(seen('Publish the week 2 quiz', { classes: [it103] as never }), { command: 'deliver', course: 'IT 103', item: 'p2' }, 'the only class needs no name')
  assert.deepEqual(seen('Publish the Sampling quiz'), { command: 'deliver', course: 'IT 103', item: 'p2' }, 'a title found in one class names the class')
})

test('a missing class or an unclear item is asked for, and the answer continues the same sentence', () => {
  const which = read('Publish the week 2 quiz') as { ask: string; choices: { label: string; pick: object }[] }
  assert.equal(which.ask, 'Which class?')
  assert.deepEqual(which.choices.map(choice => choice.label), ['IT 204 · Information Management', 'IT 103 · Quantitative Methods'])
  assert.deepEqual(seen('Publish the week 2 quiz', { pick: which.choices[1]!.pick }), { command: 'deliver', course: 'IT 103', item: 'p2' })
  const one = read('Hide the IT 204 week 1 quiz') as { ask: string; choices: { label: string; pick: object }[] }
  assert.equal(one.ask, 'Which one?')
  assert.deepEqual(one.choices.map(choice => choice.label), ['Variables check · Week 1', 'Assignment drill · Week 1'])
  assert.deepEqual(seen('Hide the IT 204 week 1 quiz', { pick: one.choices[0]!.pick }), { command: 'hide', course: 'IT 204', item: 'q1a' })
  assert.equal((read('Deliver week 2 of IT 204') as { ask: string }).ask, 'Which one?', 'a week alone can mean its material or its quiz')
  assert.equal((read('Deliver the quiz and the material of IT 204 week 2') as { ask: string }).ask, 'Which one?')
  assert.equal((read('Generate week 2') as { ask: string }).ask, 'Which class?')
  assert.equal((read('Announce that there is no class tomorrow') as { ask: string }).ask, 'Which class?')
})

test('what cannot be done is said, with the next step', () => {
  const reason = (message: string, options?: Options) => (read(message, options) as { reason: string }).reason
  assert.deepEqual(read('Mark the IT 204 week 3 quiz checked'), { reason: 'IT 204 week 3 has no assessment yet.', generate: { classId: it204.id, week: 3 } })
  assert.deepEqual(read('Deliver the IT 204 week 4 lesson'), { reason: 'IT 204 week 4 has no teaching material yet.', generate: { classId: it204.id, week: 4 } })
  assert.deepEqual(read('Publish the IT 204 week 12 quiz'), { reason: 'The teaching plan of IT 204 has no week 12.' })
  assert.equal(reason('Publish the IT 999 week 2 quiz', { openClassId: it204.id }), 'IT 999 is not one of your classes this semester.')
  assert.equal(reason('Publish the cs 101 week 2 quiz', { known: [{ code: 'CS 101', title: 'Discrete Structures' }], openClassId: it204.id }), 'CS 101 is not one of your classes this semester.')
  assert.equal(reason('Publish the IT 201 week 2 quiz', { classes: [it204, it201] as never }), 'IT 201 has no approved syllabus yet, so it has no content.')
  assert.equal(reason('Make question 9 of the IT 204 week 2 quiz harder'), 'There is no question 9. There are 6 questions. Nothing changed.')
  assert.equal(reason('Where is question 9 of the IT 204 week 2 quiz from?'), 'There is no question 9. There are 6 questions.')
  assert.equal(reason('Remove a question from the IT 204 week 2 quiz'), 'Which question should I remove? Name its number, for example question 2. Nothing changed.')
  assert.equal(reason('Add 51 questions to the IT 204 week 2 quiz'), 'Add at most 50 questions at a time. Nothing changed.')
  assert.equal(reason('Add 4 sections to the IT 204 week 2 material'), 'Add at most 3 sections at a time. Nothing changed.')
  assert.equal(reason('Rewrite questions 1 to 20 of the IT 204 Variables check quiz'), 'Change at most 12 questions at a time. Nothing changed.')
  assert.equal(reason('Rewrite section 1 of the IT 204 week 3 material'), 'This item is an uploaded file. Edit the file, then upload it again.')
  assert.equal(reason('Regenerate question 2 of the IT 204 week 2 material'), 'A teaching material has sections, not questions. Nothing changed.')
  assert.equal(reason('Announce to IT 204 block C that we meet online'), 'IT 204 has no block C. Its blocks are A and B.')
  assert.equal(reason('Deliver the IT 204 week 2 quiz on January 12'), 'Set the release date first, for example “Set the release date of the IT 204 week 2 quiz to January 12”. Then deliver it.')
})

test('dates are read in the time zone of the device, with the usual hours', () => {
  const values = (message: string, options?: Options) => (seen(message, options) as Record<string, any>).values
  const due = (words: string) => values(`Set the deadline of the IT 204 week 2 quiz to ${words}`)?.dueAt, release = (words: string) => values(`Set the release date of the IT 204 week 2 quiz to ${words}`)?.releaseAt
  assert.equal(due('January 20'), at(2027, 1, 20, 23, 59))
  assert.equal(release('January 20'), at(2027, 1, 20, 8))
  assert.equal(due('20 January 2027 at 1:30 pm'), at(2027, 1, 20, 13, 30))
  assert.equal(due('Jan. 20th, 2027 5PM'), at(2027, 1, 20, 17))
  assert.equal(due('2027-02-03 at 14:15'), at(2027, 2, 3, 14, 15))
  assert.equal(due('today at 5 pm'), at(2026, 12, 30, 17))
  assert.equal(due('tomorrow'), at(2026, 12, 31, 23, 59))
  assert.equal(due('Friday at noon'), at(2027, 1, 1, 12), '30 December 2026 is a Wednesday')
  assert.equal(due('Wednesday'), at(2026, 12, 30, 23, 59), 'the day itself while its time is still ahead')
  assert.equal(due('Wednesday at 9 am'), at(2027, 1, 6, 9), 'its next time once that has passed')
  assert.equal(due('December 1'), at(2027, 12, 1, 23, 59), 'without a year it is the next such date')
  assert.equal(release('today'), at(2026, 12, 30, 10), 'the usual hour has passed, so it opens now')
  assert.equal(release('now'), at(2026, 12, 30, 10))
  assert.deepEqual(values('Set the release date of the IT 204 week 2 quiz to January 10 and the deadline to January 20'), { releaseAt: at(2027, 1, 10, 8), dueAt: at(2027, 1, 20, 23, 59) })
  assert.deepEqual(values('Extend the deadline of the IT 204 week 2 quiz by 2 days', { items: dated('q2', { dueAt: at(2027, 1, 5, 17) }) as never }), { dueAt: at(2027, 1, 7, 17) })
  assert.deepEqual(values('Remove the deadline of the IT 204 week 2 quiz'), { dueAt: null })
  const reason = (message: string) => (read(message) as { reason: string }).reason
  assert.equal(reason('Set the deadline of the IT 204 week 2 quiz to December 1, 2026'), 'That date has passed. Which date do you mean?')
  assert.equal(reason('Set the deadline of the IT 204 week 2 quiz to today at 9 am'), 'That date has passed. Which date do you mean?')
  assert.equal(reason('Change the deadline of the IT 204 week 2 quiz'), 'Which date do you mean? For example, January 20 at 5 PM.')
  assert.equal(reason('Set the deadline of the IT 204 week 2 quiz to February 31'), 'Which date do you mean? For example, January 20 at 5 PM.')
  assert.equal(reason('Set the deadline of the IT 204 week 2 quiz to January 20 at 5'), 'Is that 5 AM or 5 PM?')
  assert.equal(reason('Extend the deadline of the IT 204 week 2 quiz by 2 days'), 'This item has no due date yet. Name one, for example January 20 at 5 PM.')
})

test('time limits and attempts keep to what the dialog allows', () => {
  const values = (message: string) => (seen(message) as Record<string, any>).values, reason = (message: string) => (read(message) as { reason: string }).reason
  assert.deepEqual(values('Set the time limit of the IT 204 week 2 quiz to 30 minutes'), { minutes: 30 })
  assert.deepEqual(values('Change the time limit of the IT 204 week 2 quiz to 45'), { minutes: 45 })
  assert.deepEqual(values('Set a 1 hour time limit on the IT 204 week 2 quiz'), { minutes: 60 })
  assert.deepEqual(values('Remove the time limit of the IT 204 week 2 quiz'), { minutes: 0 })
  assert.deepEqual(values('Set the IT 204 week 2 quiz attempts to 2'), { attempts: 2 })
  assert.deepEqual(values('Give the IT 204 week 2 quiz three attempts'), { attempts: 3 })
  assert.deepEqual(values('Set the time limit of the IT 204 week 2 quiz to 30 minutes and set the attempts to 2'), { minutes: 30, attempts: 2 })
  assert.equal(reason('Set the time limit of the IT 204 week 2 quiz to 150 minutes'), 'A time limit can be 0 to 120 minutes.')
  assert.equal(reason('Change the time limit of the IT 204 week 2 quiz'), 'A time limit can be 0 to 120 minutes.')
  assert.equal(reason('Set the attempts of the IT 204 week 2 quiz to 5'), 'Attempts can be 1 to 3.')
  assert.equal(reason('Set the time limit of the IT 204 week 2 material to 30 minutes'), 'Only an assessment with written questions has a time limit and attempts.')
})

test('an announcement and a new week keep the words of the instructor', () => {
  const inClass = { openClassId: it204.id }, announced = (message: string) => { const result = seen(message, inClass) as Record<string, any>; assert.equal(result.command, 'announce', message); return [result.block, result.text] }
  assert.deepEqual(announced('Announce: remember that the quiz is on Friday'), [undefined, 'Remember that the quiz is on Friday'])
  assert.deepEqual(announced('Post an announcement to IT 204 block B: bring your laptops at 8:00'), ['B', 'Bring your laptops at 8:00'])
  assert.deepEqual(announced('Tell the class that I will publish the quiz and change the deadline'), [undefined, 'I will publish the quiz and change the deadline'])
  assert.deepEqual(announced('Announce to IT 204 our meeting is moved'), [undefined, 'Our meeting is moved'])
  assert.deepEqual(announced('Announce no class tomorrow'), [undefined, 'No class tomorrow'])
  assert.deepEqual(announced('Post an announcement'), [undefined, ''])
  assert.deepEqual(seen('Add week 12 to IT 204 about how to remove and insert records'), { command: 'add-week', course: 'IT 204', week: 12, topic: 'How to remove and insert records' })
  assert.deepEqual(seen('Add a new week', inClass), { command: 'add-week', course: 'IT 204', topic: '' })
  assert.equal((read('Add a week to IT 201 about networks', { classes: [it204, it201] as never }) as { reason: string }).reason, 'IT 201 has no approved syllabus yet, so it has no content.')
})

test('the first of two commands is prepared, and the rest is asked for later', () => {
  assert.deepEqual(seen('Mark the IT 204 week 2 quiz checked and publish it'), { command: 'check', course: 'IT 204', item: 'q2', more: true })
  assert.deepEqual(seen('Publish the IT 204 week 2 quiz, then announce to the class that it is open'), { command: 'deliver', course: 'IT 204', item: 'q2', more: true })
  assert.deepEqual(seen('Make question 3 of the IT 204 week 2 quiz harder and shorten it'), { command: 'change-items', course: 'IT 204', item: 'q2', change: { command: 'rewrite', targets: [2] } }, 'one change said in two parts stays one change')
  const add = read('Add 2 questions to the IT 204 week 2 quiz and remove question 1') as Record<string, unknown>
  assert.deepEqual([add.command, add.more, add.request], ['add-items', true, 'Add 2 questions to the IT 204 week 2 quiz'])
})

test('questions, page requests and other work are not class commands', () => {
  for (const message of ['How do I publish a quiz?', 'What does publish do?', 'Why was the quiz hidden?', 'Open the Syllabus page', 'Go to the week 2 quiz', 'Check the quiz', 'Check the IT 204 week 2 quiz', 'Is the IT 204 week 2 quiz published?', 'Can I publish the quiz without a deadline?', 'Show me how to deliver a material', 'Publish the syllabus', 'Release the grades', 'Release the scores of the week 2 quiz', 'Hide the answers of the IT 204 week 2 quiz', 'Remove the student from IT 204', 'Remove week 3 from IT 204', 'Change the title of the IT 204 week 2 quiz to Loops', 'Rewrite the introduction of the IT 204 week 2 lesson', 'Update the class list', 'Delete the announcement', 'Remove the explanation from the IT 204 week 2 quiz', 'Where is the week 2 quiz?', 'Where is my syllabus from?', 'Update the course description', 'Add two course policies', 'Make it shorter', 'Rewrite this', 'Thank you', 'Create a quiz', 'Explain recursion', ''])
    assert.equal(read(message), null, message)
  assert.equal(read('Make it shorter', { openItemId: 'm2' }), null, '"it" can be the last answer of the chat')
  assert.equal(read('Publish the week 2 quiz', { classes: [] }), null, 'without a loaded class the message keeps its usual path')
})

test('in other views the same words are recognised without looking anything up', () => {
  for (const message of ['Mark the IT 204 week 2 quiz checked', 'Deliver the IT 204 week 2 material', 'Publish the IT 204 week 2 quiz', 'Hide the IT 204 week 2 quiz', 'Set the deadline of the IT 204 week 2 quiz to January 20 at 5 PM', 'Regenerate the IT 204 week 2 material', 'Add 5 questions to the IT 204 week 2 quiz', 'Announce to IT 204 block A that our next meeting is online', 'Add a week to IT 204 about file handling', 'Make question 3 of the IT 204 week 2 quiz harder', 'Correct question 5 of the IT 204 week 2 quiz', 'Delete the week 2 quiz'])
    assert.equal(namesClassCommand(message), true, message)
  for (const message of ['How do I publish a quiz?', 'Make 5 more practice questions for the week 2 quiz', 'Create a quiz', 'Generate week 2 for IT 204', 'Simplify the week 2 lesson', 'Rewrite section 2 of the material in simpler words', 'Where is question 3 of the IT 204 week 2 quiz from?', 'Open the week 2 quiz', 'Publish the syllabus', 'Set my reminder for tomorrow', ''])
    assert.equal(namesClassCommand(message), false, message)
})

test('the full title of an item settles which one is meant', () => {
  const twins = [...items, item('e1', 's204', 3, 'assessment', 'Evaluating services — assessment', { questions: questions(5) }), item('e2', 's204', 3, 'assessment', 'Evaluating services: concept check', { questions: questions(5) }), item('e3', 's204', 3, 'assessment', 'Quiz', { questions: questions(5) })] as never
  assert.equal((read('Deliver the evaluating services quiz of IT 204 week 3', { items: twins }) as { ask: string }).ask, 'Which one?')
  assert.deepEqual(seen('Deliver the Evaluating services — assessment quiz of IT 204 week 3', { items: twins }), { command: 'deliver', course: 'IT 204', item: 'e1' })
  assert.deepEqual(seen('Hide "Evaluating services: concept check" in IT 204', { items: twins }), { command: 'hide', course: 'IT 204', item: 'e2' })
  assert.deepEqual(seen('Make question 3 of Evaluating services: concept check harder', { items: twins, openClassId: it204.id }), { command: 'change-items', course: 'IT 204', item: 'e2', change: { command: 'rewrite', targets: [2] } })
  assert.equal((read('Publish the IT 204 week 3 quiz', { items: twins }) as { ask: string }).ask, 'Which one?', 'a title that is only the word quiz is not a name')
})
