// The tests for a small change, instead of the whole suite.
//   npm run test:related                      tests for everything not yet committed
//   npm run test:related -- --since <commit>  tests for everything changed since that commit
//   npm run test:related -- --browser         also runs the related browser tests (desktop)
//   npm run test:related -- --list            only names them
// The full suite still decides a release: npm run verify.
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { relatedTests } from './lib/related-tests.mjs'

const args = process.argv.slice(2), since = args.includes('--since') ? args[args.indexOf('--since') + 1] : 'HEAD'
/** @param {...string} command */
const git = (...command) => execFileSync('git', command, { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\n').filter(Boolean)
const untracked = git('ls-files', '--others', '--exclude-standard')
const changed = [...new Set([...git('-c', 'core.safecrlf=false', 'diff', '--name-only', '--relative', since), ...untracked])]
const files = [...git('ls-files', 'src', 'server', 'api', 'scripts', 'tests'), ...untracked].filter(file => existsSync(file) && /\.(jsx?|tsx?|mjs|cjs|css|sql)$/.test(file))
const { native, browser } = relatedTests(Object.fromEntries(files.map(file => [file, readFileSync(file, 'utf8')])), changed)

console.log(`Changed files: ${changed.length}. Related native tests: ${native.length}. Related browser tests: ${browser.length}.`)
for (const file of [...native, ...browser]) console.log(`  ${file}`)
if (args.includes('--list') || !changed.length) process.exit(0)
let failed = false
if (native.length) failed = spawnSync(process.execPath, ['scripts/test.mjs', ...native], { stdio: 'inherit' }).status !== 0
if (browser.length && args.includes('--browser')) failed = spawnSync(process.execPath, ['scripts/test-browser.mjs', ...browser, '--project=desktop', '--workers=1'], { stdio: 'inherit' }).status !== 0 || failed
else if (browser.length) console.log('Browser tests were not run. Add --browser to run the ones listed.')
process.exitCode = failed ? 1 : 0
