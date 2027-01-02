// npm test                 every native test file
// npm test -- tests/a.test.ts tests/b.test.ts   only these
// npm run test:hosted      as on Vercel (VERCEL=1), only the files whose result can differ there
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { hostedTests } from './lib/related-tests.mjs'

const args = process.argv.slice(2), hosted = args.includes('--hosted'), chosen = args.filter(arg => !arg.startsWith('--'))
const sources = () => Object.fromEntries(['src', 'server', 'api', 'scripts', 'tests'].flatMap(folder => readdirSync(folder, { recursive: true, encoding: 'utf8' }).map(name => `${folder}/${name.replaceAll('\\', '/')}`)).filter(name => /\.(jsx?|tsx?|mjs)$/.test(name)).map(name => [name, readFileSync(name, 'utf8')]))
const files = chosen.length ? chosen : hosted ? hostedTests(sources()) : readdirSync('tests').filter(name => name.endsWith('.test.ts')).sort().map(name => `tests/${name}`)
if (!files.length) throw new Error('Verification requires test files. Check deployment ignore rules.')
// Database and document suites start Postgres WASM and isolated extraction
// workers. Run one file per process, serially, so released worker memory is
// returned before the next suite starts on development machines with limited RAM.
// A closed local proxy keeps every test off the internet: a real search that answers slowly cannot fail a test.
const offline = { NODE_USE_ENV_PROXY: '1', HTTPS_PROXY: 'http://127.0.0.1:9', HTTP_PROXY: 'http://127.0.0.1:9', NO_PROXY: '127.0.0.1,localhost,[::1]' }
const failures = []
for (const file of files) {
  // Give each suite its own temporary directory, including fixtures that do
  // not remove their temporary databases themselves.
  const suiteTemp = mkdtempSync(join(tmpdir(), 'edupulse-native-suite-'))
  try {
    const result = spawnSync(process.execPath, ['--import', 'tsx', '--test', '--test-concurrency=1', file], {
      env: { ...process.env, ...offline, ...(hosted && { VERCEL: '1' }), TMPDIR: suiteTemp, TMP: suiteTemp, TEMP: suiteTemp },
      stdio: 'inherit',
    })
    if (result.error) throw result.error
    if (result.status !== 0) failures.push({ file, status: result.status, signal: result.signal })
  } finally {
    rmSync(suiteTemp, { recursive: true, force: true, maxRetries: 3 })
  }
}

console.log(`Native test files: ${files.length}; failed: ${failures.length}`)
for (const failure of failures) {
  console.error(`✖ ${failure.file} (status ${failure.status ?? 'null'}${failure.signal ? `, signal ${failure.signal}` : ''})`)
}
process.exitCode = failures.length ? 1 : 0
