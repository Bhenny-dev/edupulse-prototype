import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { guidePause, pauseProblems } from '../scripts/lib/docs-pause.mjs'

const pause = guidePause()
test('while guides are paused, a guide that comes back is refused and no capture starts', { skip: !pause && 'guides are not paused' }, () => {
  assert.deepEqual(pauseProblems(pause!, ['feature-documentation/backend-system/vercel.md', 'feature-documentation/archive/system-manual.md']), [])
  assert.match(pauseProblems(pause!, ['feature-documentation/system-manual/01-getting-started/01.png'])[0], /system-manual must not come back yet/)
  const build = spawnSync(process.execPath, ['scripts/build-capture.mjs'], { encoding: 'utf8', timeout: 20_000 })
  assert.equal(build.status, 1)
  assert.match(build.stderr, /paused by the owner since/)
})
