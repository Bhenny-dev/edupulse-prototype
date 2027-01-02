// The standing rules in the root decisions.md: short enough to read every time, each with a guard that exists.
export const RULES_LIMIT = 16_000

/** @param {string} text the page @param {(path: string) => boolean} exists whether a path under edupulse-app exists */
export function ruleProblems(text, exists) {
  if (!text.trim()) return ['The required root decisions.md file is missing or empty.']
  const problems = []
  if (text.length > RULES_LIMIT) problems.push(`decisions.md holds ${text.length} characters; the limit is ${RULES_LIMIT}. Keep one row per rule and put the story in the commit message.`)
  const rows = text.split('\n').filter(line => /^\|/.test(line) && !/^\|\s*(-|Rule\s*\|)/.test(line)).map(line => line.split('|').slice(1, -1).map(cell => cell.trim()))
  if (!rows.length) problems.push('decisions.md has no rules.')
  for (const [rule = '', guard = ''] of rows) {
    const guards = [...guard.matchAll(/`([^`]+)`/g)].map(match => match[1].replace(/^db:/, 'supabase/migrations/'))
    if (!guards.length) problems.push(`This rule names no guard: ${rule}`)
    for (const path of guards) if (!exists(path)) problems.push(`The guard ${path} does not exist: ${rule}`)
  }
  return problems
}
