import test from 'node:test'
import assert from 'node:assert/strict'
import {RULES_LIMIT,ruleProblems} from '../scripts/lib/decision-log.mjs'

const page=(rows:string)=>`# Rules\n\n| Rule | Guard |\n| --- | --- |\n${rows}\n`,exists=(path:string)=>['tests/a.test.ts','supabase/migrations/1_rule.sql'].includes(path)
test('every standing rule names a guard that exists, and the page stays short',()=>{
 assert.deepEqual(ruleProblems(page('| No clash. | `tests/a.test.ts`, `db:1_rule.sql` |'),exists),[])
 assert.match(ruleProblems(page('| No clash. | `tests/gone.test.ts` |'),exists)[0],/tests\/gone\.test\.ts does not exist: No clash/)
 assert.match(ruleProblems(page('| No clash. | later |'),exists)[0],/names no guard: No clash/)
 assert.match(ruleProblems(page('| No clash. | `tests/a.test.ts` |')+'x'.repeat(RULES_LIMIT),exists)[0],/limit/)
 assert.match(ruleProblems('',exists)[0],/missing or empty/);assert.match(ruleProblems('# Rules\n',exists)[0],/no rules/)
})
