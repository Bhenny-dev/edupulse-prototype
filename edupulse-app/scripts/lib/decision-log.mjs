// The required memory in the root decisions.md: standing rules with a guard that exists, and one line for every recent edit.
// It stays short enough to read before every edit.
export const RULES_LIMIT = 20_000
export const RECENT_LIMIT = 30
export const LINE_LIMIT = 400

/** @param {string} text the page @param {(path: string) => boolean} exists whether a path under edupulse-app exists */
export function ruleProblems(text, exists) {
  if (!text.trim()) return ['The required root decisions.md file is missing or empty.']
  const problems = []
  if (text.length > RULES_LIMIT) problems.push(`decisions.md holds ${text.length} characters; the limit is ${RULES_LIMIT}. Keep one row per rule and one line per edit; the story goes in the commit message.`)
  const recent = text.split('\n').filter(line => /^- \d{4}-\d{2}-\d{2}: /.test(line))
  if (!recent.length) problems.push('decisions.md has no recent changes. Add "- YYYY-MM-DD: what changed, why, and how it was checked." under Recent changes.')
  if (recent.length > RECENT_LIMIT) problems.push(`decisions.md holds ${recent.length} recent changes; the limit is ${RECENT_LIMIT}. Move the oldest lines to feature-documentation/archive/decisions-recent.md.`)
  for (const line of recent) if (line.length > LINE_LIMIT) problems.push(`This recent change is longer than ${LINE_LIMIT} characters: ${line.slice(0, 80)}…`)
  const rows = text.split('\n').filter(line => /^\|/.test(line) && !/^\|\s*(-|Rule\s*\|)/.test(line)).map(line => line.split('|').slice(1, -1).map(cell => cell.trim()))
  if (!rows.length) problems.push('decisions.md has no rules.')
  for (const [rule = '', guard = ''] of rows) {
    const guards = [...guard.matchAll(/`([^`]+)`/g)].map(match => match[1].replace(/^db:/, 'supabase/migrations/'))
    if (!guards.length) problems.push(`This rule names no guard: ${rule}`)
    for (const path of guards) if (!exists(path)) problems.push(`The guard ${path} does not exist: ${rule}`)
  }
  return problems
}

/** Every edit of the project is recorded in decisions.md. @param {string[]} changed the files of a commit or a range */
export function recordProblems(changed) {
  const files = changed.filter(Boolean)
  return !files.length || files.includes('decisions.md') ? [] : [`decisions.md is required for every edit, and this change of ${files.length} file(s) does not record itself there. Read it, then add one line under "Recent changes".`]
}

/** All work is on main in the project folder. @param {string} branch the branch a commit goes to, empty in a checkout without one */
export const branchProblems = branch => branch === 'main' ? [] : [`This commit is ${branch ? `on the branch ${branch}` : 'in a separate copy'}. Work is committed only on main in the project folder; there are no other copies of the system (decisions.md).`]
