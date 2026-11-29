type Choice = { id: string; text: string }
type MatchingPrompt = { questions: Choice[]; answers: Choice[]; instructions: string }
type Question = { text?: string; responseFormat?: string }

const numbered = /^([1-9]\d{0,2})[.)]\s+(.+)$/
const lettered = /^([A-Z])[.)]\s+(.+)$/

function choice(line: string, pattern: RegExp): Choice | undefined {
  const match = pattern.exec(line)
  if (match) return { id: match[1]!, text: match[2]! }
}

function prompt(questions: Choice[], answers: Choice[], before: string, after: string[]): MatchingPrompt | undefined {
  if (!questions.length || !answers.length) return
  if ([questions, answers].some(group => new Set(group.map(item => item.id)).size !== group.length)) return
  return { questions, answers, instructions: [before.trim(), after.join('\n').trim()].filter(Boolean).join('\n\n') }
}

/** Delivered questions store the two sets as labelled lines or a two-column Markdown table. */
export function matchingPrompt(question: Question): MatchingPrompt | undefined {
  if (question.responseFormat !== 'matching' || !question.text) return
  const lines = question.text.split(/\r?\n/).map(line => line.trim())
  const tableRule = lines.findIndex(line => /^\|\s*:?-{3,}:?\s*\|\s*:?-{3,}:?\s*\|$/.test(line))
  const questions: Choice[] = [], answers: Choice[] = []
  if (tableRule > 0 && /^\|[^|]+\|[^|]+\|$/.test(lines[tableRule - 1]!)) {
    let end = tableRule + 1
    for (; lines[end]?.startsWith('|'); end++) {
      const row = /^\|([^|]+)\|([^|]+)\|$/.exec(lines[end]!)
      const left = row && choice(row[1]!.trim(), numbered)
      const right = row && choice(row[2]!.trim(), lettered)
      if (!left || !right) return
      questions.push(left)
      answers.push(right)
    }
    return prompt(questions, answers, lines.slice(0, tableRule - 1).join('\n'), lines.slice(end))
  }

  const start = lines.findIndex(line => numbered.test(line))
  if (start === -1) return
  let end = start
  for (; end < lines.length; end++) {
    const line = lines[end]!
    if (!line || /^(?:\*\*)?Answers:?(?:\*\*)?$/i.test(line)) continue
    const left = choice(line, numbered), right = choice(line, lettered)
    if (left && !answers.length) questions.push(left)
    else if (right) answers.push(right)
    else break
  }
  if (lines.slice(end).some(line => numbered.test(line) || lettered.test(line))) return
  const before = lines.slice(0, start).join('\n').trimEnd().replace(/(?:^|\n)(?:\*\*)?Questions:?(?:\*\*)?$/i, '')
  return prompt(questions, answers, before, lines.slice(end))
}

export function matchingLinks(prompt: MatchingPrompt, answer: unknown): Map<string, string> | undefined {
  const links = new Map<string, string>()
  if (answer == null || answer === '') return links
  if (typeof answer !== 'string') return
  for (const pair of answer.trim().split(/\s*[,\n]\s*/)) {
    const match = /^(\d+)\s*[-–—]\s*([a-z])$/i.exec(pair)
    if (!match) return
    const question = match[1]!, option = match[2]!.toUpperCase()
    if (links.has(question) || !prompt.questions.some(item => item.id === question) || !prompt.answers.some(item => item.id === option)) return
    links.set(question, option)
  }
  return links
}

export function assessmentResponseComplete(question: Question, answer: unknown) {
  const matching = matchingPrompt(question)
  if (matching) return matchingLinks(matching, answer)?.size === matching.questions.length
  return typeof answer === 'number' || (typeof answer === 'string' && Boolean(answer.trim()))
}
