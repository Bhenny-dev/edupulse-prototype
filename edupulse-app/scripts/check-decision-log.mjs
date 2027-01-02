import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ruleProblems } from './lib/decision-log.mjs'

const app = resolve(dirname(fileURLToPath(import.meta.url)), '..'), page = resolve(app, '../decisions.md')
const problems = ruleProblems(existsSync(page) ? readFileSync(page, 'utf8') : '', path => existsSync(resolve(app, path)))
if (problems.length) {
  console.error(`Standing rules check failed:\n\n${problems.map(problem => `- ${problem}`).join('\n')}\n`)
  process.exit(1)
}
console.log('Standing rules check passed: decisions.md is short, every rule has a guard that exists, and recent edits are recorded.')
