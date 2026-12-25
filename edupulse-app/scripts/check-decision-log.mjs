import { execFileSync } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { decisionLogProblems } from './lib/decision-log.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const ledger = resolve(root, 'decisions.md')
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
const paths = output => output.split('\0').filter(Boolean)
const args = process.argv.slice(2)
let changed

if (args[0] === '--staged') {
  changed = paths(git('diff', '--cached', '--name-only', '--no-renames', '-z'))
} else if (args[0] === '--range') {
  const range = args[1]
  if (!range || !range.includes('..')) throw new Error('Usage: check-decision-log.mjs --range <base>..<head>')
  const [base, head] = range.split('..', 2)
  changed = /^0+$/.test(base)
    ? paths(git('diff-tree', '--root', '--no-commit-id', '-r', '--name-only', '--no-renames', '-z', head))
    : paths(git('diff', '--name-only', '--no-renames', '-z', range))
} else {
  changed = [
    ...paths(git('diff', '--name-only', '--no-renames', '-z', 'HEAD')),
    ...paths(git('ls-files', '--others', '--exclude-standard', '-z')),
  ]
}

const ledgerExists = existsSync(ledger) && statSync(ledger).size > 0
const problems = decisionLogProblems(changed, ledgerExists)
if (problems.length) {
  console.error(`Decision memory check failed:\n\n${problems.map(problem => `- ${problem}`).join('\n')}\n`)
  process.exit(1)
}

console.log(changed.length
  ? `Decision memory check passed: decisions.md accompanies ${new Set(changed).size - (changed.includes('decisions.md') ? 1 : 0)} other changed file(s).`
  : 'Decision memory check passed: no repository edits detected.')
