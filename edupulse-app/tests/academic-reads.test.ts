import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { academicRows } from '../server/domains/academic.js'

test('populated academic reads retain records beyond the former 50,000-row cutoff and fail rather than return a partial prefix',async()=>{
 const rows=Array.from({length:51123},(_,id)=>({id}))
 const client=(fail=false)=>({from:()=>({select(){return this},order(){return this},async range(from:number,to:number){return fail&&from>=500?{data:null,error:{code:'unavailable'}}:{data:rows.slice(from,to+1),error:null}}})})
 assert.deepEqual(await academicRows(client() as never,'attempts'),rows)
 await assert.rejects(academicRows(client(true) as never,'attempts'),/could not be loaded completely/)
})

test('population provenance remains private and grants no browser role read/write access',async()=>{
 const db=await PGlite.create()
 try{
  await db.exec('CREATE ROLE anon;CREATE ROLE authenticated;CREATE SCHEMA auth;CREATE SCHEMA edupulse_private;GRANT USAGE ON SCHEMA edupulse_private TO authenticated;CREATE TABLE auth.users(id uuid PRIMARY KEY)')
  await db.exec(await readFile('supabase/migrations/20261125103432_academic_population_audit.sql','utf8'))
  const row=(await db.query<{read:boolean;write:boolean}>("SELECT has_table_privilege('authenticated','edupulse_private.population_batches','SELECT') AS read,has_table_privilege('authenticated','edupulse_private.population_batches','INSERT') AS write")).rows[0]!
  assert.deepEqual(row,{read:false,write:false})
  await db.exec('SET ROLE authenticated')
  await assert.rejects(db.query('SELECT * FROM edupulse_private.population_batches'),/permission denied/)
 }finally{await db.close()}
})
