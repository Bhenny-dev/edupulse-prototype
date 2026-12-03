import { execFileSync } from 'node:child_process'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const [mode = '--plan', batchArg] = process.argv.slice(2)
const actions = ['--plan', '--rehearse', '--apply', '--preflight']
const batchCount = 8
const batch = batchArg === undefined ? null : Number(batchArg)
if (!actions.includes(mode) || (batch !== null && (!/^\d+$/.test(batchArg) || batch >= batchCount))) {
  throw new Error('Use --plan, --rehearse, --apply or --preflight with an optional batch number from 0 to 7.')
}
if (readFileSync('supabase/.temp/project-ref', 'utf8').trim() !== 'xyziepdkdvvuhgkymooo') {
  throw new Error('The linked project must be EduPulse.')
}
const out = resolve('.data/course-practice-seed')
mkdirSync(out, { recursive: true })
const cli = join(process.env.APPDATA || '', 'npm/node_modules/supabase/dist/supabase.js')
const sql = readFileSync(new URL('./lib/seed-course-practice.sql', import.meta.url), 'utf8')
const migration = mode === '--preflight'
  ? readFileSync('supabase/migrations/20261203143123_label_seeded_practice.sql', 'utf8')
  : ''
const totals = {}
for (const index of batch === null ? Array.from({ length: batchCount }, (_, i) => i) : [batch]) {
  const filename = join(out, `${mode.slice(2)}-${index}`)
  writeFileSync(filename + '.sql', sql.replace('BEGIN;', 'BEGIN;\n' + migration)
    .replaceAll('__BATCH_COUNT__', String(batchCount)).replaceAll('__BATCH__', String(index))
    .replace('__MODE__', mode === '--plan' || mode === '--preflight' ? 'plan' : 'write')
    .replace('__FINISH__', mode === '--apply' ? 'COMMIT' : 'ROLLBACK'))
  try {
    const { rows } = JSON.parse(execFileSync(process.execPath, [cli, 'db', 'query', '--linked', '--file', filename + '.sql', '--output', 'json'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }))
    writeFileSync(filename + '.json', JSON.stringify(rows))
    for (const { status, total } of rows) totals[status] = (totals[status] || 0) + total
    console.log(JSON.stringify({ batch: index, counts: rows }))
  } catch (error) {
    writeFileSync(filename + '.error.log', String(error.stderr || error.message))
    throw new Error(`Seed stopped in batch ${index}. Check its private diagnostic in .data/course-practice-seed.`)
  }
}
console.log(JSON.stringify({ mode, totals }))
