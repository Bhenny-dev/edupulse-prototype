import { readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

const files = readdirSync('tests').filter(name => name.endsWith('.test.ts')).sort().map(name => `tests/${name}`)
if (!files.length) throw new Error('Verification requires test files. Check deployment ignore rules.')
// Database and document suites start Postgres WASM and isolated extraction
// workers. Run one file per process, serially, so released worker memory is
// returned before the next suite starts on development machines with limited RAM.
const failures = []
for (const file of files) {
  const result = spawnSync(process.execPath, ['--import', 'tsx', '--test', '--test-concurrency=1', file], { stdio: 'inherit' })
  if (result.error) throw result.error
  if (result.status !== 0) failures.push({ file, status: result.status, signal: result.signal })
}

console.log(`Native test files: ${files.length}; failed: ${failures.length}`)
for (const failure of failures) {
  console.error(`✖ ${failure.file} (status ${failure.status ?? 'null'}${failure.signal ? `, signal ${failure.signal}` : ''})`)
}
process.exitCode = failures.length ? 1 : 0
