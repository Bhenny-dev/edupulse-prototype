import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'

test('no office document, spreadsheet, PDF or settings file with real records or keys is tracked',t=>{
 let files:string[]
 try{files=execFileSync('git',['ls-files','-z','--full-name',':/'],{encoding:'utf8',maxBuffer:1<<26,stdio:['ignore','pipe','ignore']}).split('\0').filter(Boolean)}catch{return t.skip('not a Git checkout')}
 assert.deepEqual(files.filter(file=>/\.(xlsx?|csv|docx?|pdf|pptx?)$/i.test(file)||/(^|\/)\.env(?!\.example$)/.test(file)),[])
})
