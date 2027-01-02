import test from 'node:test'
import assert from 'node:assert/strict'
import {hostedTests,relatedTests} from '../scripts/lib/related-tests.mjs'

const files={
 'src/utils/times.ts':'export const overlap=()=>true',
 'src/components/Card.jsx':"import {overlap} from '../utils/times'\nexport default()=><button className=\"schedule-card\" aria-label=\"Open this meeting\">Show</button>",
 'server/config.ts':'export const hosted=()=>Boolean(process.env.VERCEL)',
 'server/http.ts':"import {hosted} from './config.js'",
 'tests/times.test.ts':"import {overlap} from '../src/utils/times'",
 'tests/http.test.ts':"import {handle} from '../server/http.js'",
 'tests/fixture.ts':"export const migrations=['20270102090000_student_timetable_conflicts']",
 'tests/timetable.test.ts':"import {migrations} from './fixture'",
 'tests/browser/schedule.spec.ts':"page.getByRole('button',{name:'Open this meeting'});page.locator('.schedule-card')",
 'tests/browser/login.spec.ts':"page.getByLabel('Password')",
}
test('a small change runs only the tests that reach it',()=>{
 assert.deepEqual(relatedTests(files,['src/utils/times.ts']),{native:['tests/times.test.ts'],browser:[]})
 assert.deepEqual(relatedTests(files,['server/config.ts']).native,['tests/http.test.ts'],'through the files between them')
 assert.deepEqual(relatedTests(files,['supabase/migrations/20270102090000_student_timetable_conflicts.sql']).native,['tests/timetable.test.ts'],'a migration is found by its name')
 assert.deepEqual(relatedTests(files,['src/components/Card.jsx']),{native:[],browser:['tests/browser/schedule.spec.ts']},'a screen is found by its wording')
 assert.deepEqual(relatedTests(files,['docs/notes.md']),{native:[],browser:[]})
})
test('the hosted run keeps only tests that reach the setting Vercel changes',()=>{
 assert.deepEqual(hostedTests(files),['tests/http.test.ts'])
})
