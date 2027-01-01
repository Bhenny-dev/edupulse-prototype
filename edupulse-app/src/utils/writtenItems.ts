import type { Item } from './classItems'

/** What can be changed in one item: the questions of an assessment or the sections of a teaching material. */
export type ItemList = 'questions' | 'sections'
/** Positions start at 0. `insertAt` and `count` are for new sections. */
export type Change = { command: 'rewrite' | 'add' | 'remove'; targets: number[]; insertAt?: number; count?: number; part?: 'explanation' }

export const CHANGE_LIMIT = { questions: 12, sections: 6 } as const
/** How many new questions or sections one request of the instructor can add, and the number offered first. */
export const ADD_LIMIT = { questions: 50, sections: 3 } as const, ADD_USUAL = { questions: 5, sections: 1 } as const
export const NOTHING_WRITTEN = 'This item is an uploaded file. Edit the file, then upload it again.'

/** "questions 3, 4 and 7" */
export function positionNames(list: ItemList, targets: number[]) {
  const numbers = [...targets].sort((a, b) => a - b).map(position => position + 1), noun = list === 'questions' ? 'question' : 'section'
  return numbers.length === 1 ? `${noun} ${numbers[0]}` : `${noun}s ${numbers.slice(0, -1).join(', ')} and ${numbers.at(-1)}`
}

/** The list a change works on. An uploaded file and a submission bin have none. */
export function changeList(content: Item['content'] | null | undefined): ItemList | null {
  if (!content || content.fileAssessment || content.submissionOnly || content.ai?.manualAttachment) return null
  if (content.questions?.length) return 'questions'
  return content.sections?.some((section: { body?: string }) => section.body?.trim() && section.body.trim() !== 'Open the attached files.') ? 'sections' : null
}
