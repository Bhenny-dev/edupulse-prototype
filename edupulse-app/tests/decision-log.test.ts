import test from 'node:test'
import assert from 'node:assert/strict'
import {LINE_LIMIT,RECENT_LIMIT,RULES_LIMIT,branchProblems,recordProblems,ruleProblems} from '../scripts/lib/decision-log.mjs'

const page=(rows:string)=>`# Rules\n\n| Rule | Guard |\n| --- | --- |\n${rows}\n\n- 2027-01-02: A change.\n`,exists=(path:string)=>['tests/a.test.ts','supabase/migrations/1_rule.sql'].includes(path)
test('every standing rule names a guard that exists, and the page stays short',()=>{
 assert.deepEqual(ruleProblems(page('| No clash. | `tests/a.test.ts`, `db:1_rule.sql` |'),exists),[])
 assert.match(ruleProblems(page('| No clash. | `tests/gone.test.ts` |'),exists)[0],/tests\/gone\.test\.ts does not exist: No clash/)
 assert.match(ruleProblems(page('| No clash. | later |'),exists)[0],/names no guard: No clash/)
 assert.match(ruleProblems(page('| No clash. | `tests/a.test.ts` |')+'x'.repeat(RULES_LIMIT),exists)[0],/limit/)
 assert.match(ruleProblems('',exists)[0],/missing or empty/);assert.match(ruleProblems('# Rules\n',exists).join(' '),/no rules/)
})
test('every edit is recorded in decisions.md, in one short line, and old lines move out',()=>{
 const rule='| No clash. | `tests/a.test.ts` |'
 assert.deepEqual(recordProblems([]),[]);assert.deepEqual(recordProblems(['src/a.ts','decisions.md']),[])
 assert.match(recordProblems(['edupulse-app/src/a.ts'])[0],/required for every edit/);assert.match(recordProblems(['README.md'])[0],/required for every edit/)
 assert.match(ruleProblems(page(rule).replace(/- 2027.*/,''),exists)[0],/no recent changes/)
 assert.match(ruleProblems(page(rule)+'- 2027-01-01: Older.\n'.repeat(RECENT_LIMIT),exists)[0],/Move the oldest/)
 assert.match(ruleProblems(page(rule)+`- 2027-01-01: ${'x'.repeat(LINE_LIMIT)}\n`,exists)[0],/longer than/)
})
test('work is committed on main only, never on a branch or in a separate copy',()=>{
 assert.deepEqual(branchProblems('main'),[])
 assert.match(branchProblems('claude/new-look')[0],/on the branch claude\/new-look.*only on main/);assert.match(branchProblems('')[0],/in a separate copy.*only on main/)
})
