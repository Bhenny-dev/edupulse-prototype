import test from 'node:test'
import assert from 'node:assert/strict'
import {readWorkspaceViews,saveWorkspaceViews,workspaceViewKey} from '../src/utils/workspaceViewState.js'

const memory=()=>{const rows=new Map<string,string>();return {rows,getItem:(key:string)=>rows.get(key)||null,setItem:(key:string,value:string)=>{rows.set(key,value)}}}
test('class-code reload hints keep navigation only, isolated from other support subjects',()=>{
 const tab=memory(),key=workspaceViewKey('support-admin-instructor-a','instructor')
 const state=new Map<string,unknown>([['class:course-a:A:code-display',true],['class:course-a:A:code-menu',false],['class:course-a:A:code-confirm','regenerate'],['class:course-a:A:code','PRIVATE7'],['class:course-a:A:code-payload',{action:'regenerate'}],['class:course-b:B:code-display','PRIVATE7'],['class:course-b:B:code-confirm','execute']])
 saveWorkspaceViews(key,state,tab)
 assert.deepEqual([...readWorkspaceViews(key,tab)],[[...state][0],[...state][1],[...state][2]])
 assert.equal(tab.rows.get(key)!.includes('PRIVATE7'),false)
 assert.equal(readWorkspaceViews(workspaceViewKey('support-admin-instructor-b','instructor'),tab).size,0)
 assert.equal(readWorkspaceViews(workspaceViewKey('support-other-instructor-a','instructor'),tab).size,0)
})
test('reload view references are isolated by owner, support subject and role and preserve Set values',()=>{
 const tab=memory(),owner=workspaceViewKey('support-admin-student-a','student')
 const state=new Map<string,unknown>([['course-location','s1'],['course:s1:expanded',new Set([1,2,18])],['course:s1:selected',new Set(['material-1'])],['course:s1:reader','material-1'],['course:s1:mode','document'],['course:s1:delivery',null],['slide:material-1',2],['syllabus-sources-open:s1',true],['syllabus-source-reader:s1','source-id'],['syllabus-source-menu:s1','source-key']])
 saveWorkspaceViews(owner,state,tab)
 const loaded=readWorkspaceViews(owner,tab)
 assert.equal(loaded.get('course-location'),'s1');assert.deepEqual(loaded.get('course:s1:expanded'),new Set([1,2,18]));assert.deepEqual(loaded.get('course:s1:selected'),new Set(['material-1']));assert.equal(loaded.get('slide:material-1'),2)
 assert.equal(loaded.get('syllabus-source-reader:s1'),'source-id');assert.equal(loaded.get('syllabus-source-menu:s1'),'source-key')
 for(const scope of [workspaceViewKey('support-admin-student-b','student'),workspaceViewKey('support-other-student-a','student'),workspaceViewKey('support-admin-student-a','instructor')])assert.equal(readWorkspaceViews(scope,tab).size,0)
})
test('view persistence excludes response caches, content, credentials, commands and malformed values',()=>{
 const tab=memory(),key=workspaceViewKey('owner','instructor')
 saveWorkspaceViews(key,new Map<string,unknown>([['syllabus-sources:s1',{rows:[{text:'Private source text'}]}],['course:s1:expanded','not a set'],['course:s1:selected',new Set([1])],['course:s1:reader',{command:'publish'}],['credential','secret'],['pending-command',()=>{}],['course:s1:mode','execute'],['slide:material-1',Infinity],['academic-reader:courseware','publication-1']]),tab)
 assert.deepEqual([...readWorkspaceViews(key,tab)],[['academic-reader:courseware','publication-1']])
 assert.equal(tab.rows.get(key)!.includes('Private source text'),false);assert.equal(tab.rows.get(key)!.includes('secret'),false)
 for(const value of ['not-json','null',JSON.stringify({version:1,entries:[['course:s1:expanded',{set:['wrong']}],['course:s1:reader',false],['__proto__','unsafe']]})]){tab.rows.set(key,value);assert.equal(readWorkspaceViews(key,tab).size,0)}
 const denied={getItem:()=>{throw new Error('Denied')},setItem:()=>{throw new Error('Denied')}}
 assert.equal(readWorkspaceViews(key,denied).size,0);assert.doesNotThrow(()=>saveWorkspaceViews(key,new Map([['course-location','s1']]),denied))
})
test('layout reload state stores one allowed open surface without search queries or private payloads',()=>{
 const tab=memory(),key=workspaceViewKey('support-admin-student-a','student')
 for(const overlay of [null,'search','account','notifications','roles','language','mobile']){
  saveWorkspaceViews(key,new Map<string,unknown>([['layout-overlay',overlay],['layout-search-query','private query'],['layout-account',{email:'private@example.com'}],['layout-notifications',[{message:'private notice'}]]]),tab)
  assert.deepEqual([...readWorkspaceViews(key,tab)],[['layout-overlay',overlay]])
  assert.equal(tab.rows.get(key)!.includes('private'),false)
 }
 assert.equal(readWorkspaceViews(workspaceViewKey('support-admin-student-b','student'),tab).size,0)
 assert.equal(readWorkspaceViews(workspaceViewKey('support-admin-student-a','instructor'),tab).size,0)
 for(const invalid of ['settings',true,1,['search'],{overlay:'search'}]){
  saveWorkspaceViews(key,new Map([['layout-overlay',invalid]]),tab)
  assert.equal(readWorkspaceViews(key,tab).has('layout-overlay'),false)
 }
 saveWorkspaceViews(key,new Map([['layout-overlay','account']]),tab)
 saveWorkspaceViews(key,new Map([['layout-overlay',null]]),tab)
 assert.equal(readWorkspaceViews(key,tab).get('layout-overlay'),null)
})
test('large view histories stay bounded without changing the live map',()=>{
 const tab=memory(),key=workspaceViewKey('owner','instructor'),state=new Map<string,unknown>(Array.from({length:250},(_,i)=>[`course:syllabus-${i}:reader`,'x'.repeat(200)]))
 state.set('course-location','most-recent')
 saveWorkspaceViews(key,state,tab)
 assert.equal(state.size,251);assert.equal(readWorkspaceViews(key,tab).size,200);assert.equal(readWorkspaceViews(key,tab).get('course-location'),'most-recent')
 assert.ok(new TextEncoder().encode(tab.rows.get(key)).length<=65_536)
 const unicode=new Map<string,unknown>(Array.from({length:200},(_,i)=>[`course:unicode-${i}:reader`,'\u8bfe'.repeat(200)]));unicode.set('course-location','latest')
 saveWorkspaceViews(key,unicode,tab)
 assert.ok(new TextEncoder().encode(tab.rows.get(key)).length<=65_536);assert.ok(readWorkspaceViews(key,tab).size<200);assert.equal(readWorkspaceViews(key,tab).get('course-location'),'latest')
 tab.rows.set(key,'x'.repeat(65_537));assert.equal(readWorkspaceViews(key,tab).size,0)
})

test('source popover reload stores only bounded coordinates and a content signature',()=>{
 const tab=memory(),key=workspaceViewKey('instructor','instructor'),reference={section:2,start:10,end:50,signature:'123456'}
 saveWorkspaceViews(key,new Map<string,unknown>([['source-inspector:item',reference],['source-inspector:item:retained','source-id'],['source-inspector:unsafe',{...reference,text:'Private generated and source text'}],['source-inspector:oversize',{...reference,end:5000}]]),tab)
 assert.deepEqual(readWorkspaceViews(key,tab).get('source-inspector:item'),reference)
 assert.equal(readWorkspaceViews(key,tab).has('source-inspector:unsafe'),false);assert.equal(readWorkspaceViews(key,tab).has('source-inspector:oversize'),false)
 assert.equal(tab.rows.get(key)!.includes('Private generated'),false)
})

test('syllabus dialog references restore only authorized record IDs and bounded version indexes',()=>{
 const tab={getItem:()=>raw,setItem:(_key:string,value:string)=>{raw=value}},key='syllabus-test';let raw=''
 saveWorkspaceViews(key,new Map<string,unknown>([['syllabus-reader','shared:99999999-1111-4111-8111-111111111111'],['syllabus-adopt','share-id'],['syllabus-suspend','owned'],['syllabus-history','obsolete'],['syllabus-share','owned'],['syllabus-delete','owned'],['syllabus-version',2],['syllabus-email','private@example.invalid'],['syllabus-version-bad',99]]),tab)
 const result=readWorkspaceViews(key,tab)
 assert.equal(result.has('syllabus-version'),false);assert.equal(result.has('syllabus-history'),false);assert.equal(result.get('syllabus-adopt'),'share-id');assert.equal(result.get('syllabus-share'),'owned');assert.equal(result.has('syllabus-email'),false)
})

test('monitoring reload keeps only bounded class/student/action references',()=>{
 const tab=memory(),key=workspaceViewKey('owner','instructor'),scope=JSON.stringify(['a'.repeat(32),'BSIT-1A'])
 const entries=new Map<string,unknown>([[`monitoring-detail:${scope}:assessments`,'SYN-001'],[`monitoring-roster-member:${scope}`,'student@example.invalid'],[`monitoring-roster-action:${scope}`,'suspend'],['monitoring-form',{name:'Unsaved private form'}]])
 saveWorkspaceViews(key,entries,tab)
 assert.equal(readWorkspaceViews(key,tab).get(`monitoring-detail:${scope}:assessments`),'SYN-001')
 assert.equal(readWorkspaceViews(key,tab).get(`monitoring-roster-action:${scope}`),'suspend')
 assert.equal(tab.rows.get(key)!.includes('Unsaved private form'),false)
})


test('monitoring menus and roster filters retain only bounded navigation hints',()=>{
 const tab=memory(),key=workspaceViewKey('owner','instructor'),scope='["course","block"]'
 const entries:[string,unknown][]=[[`monitoring-roster-menu:${scope}`,'learner-ref'],[`monitoring-roster-page:${scope}`,1],[`monitoring-roster-status:${scope}`,'active'],[`monitoring-roster-add:${scope}`,true],[`monitoring-menu:${scope}:materials`,'results']]
 saveWorkspaceViews(key,new Map(entries),tab);assert.deepEqual([...readWorkspaceViews(key,tab)],entries)
 for(const [name] of entries){saveWorkspaceViews(key,new Map([[name,{command:'submit',email:'private'}]]),tab);assert.equal(readWorkspaceViews(key,tab).size,0)}
 saveWorkspaceViews(key,new Map<string,unknown>([[`monitoring-roster-page:${scope}`,99],[`monitoring-roster-status:${scope}`,'approve'],[`monitoring-menu:${scope}:materials`,'submit']]),tab);assert.equal(readWorkspaceViews(key,tab).size,0)
})

test('chat source reload stores only bounded source/message/thread IDs and topic expansion, never response text',()=>{
 const tab=memory(),key=workspaceViewKey('owner','instructor'),hint={threadId:'thread',messageId:'reply',sourceId:'release:item'}
 saveWorkspaceViews(key,new Map<string,unknown>([['pulse-source',hint],['course:s:topic-expanded',new Set(['1:topic'])]]),tab)
 assert.deepEqual(readWorkspaceViews(key,tab).get('pulse-source'),hint)
 assert.deepEqual(readWorkspaceViews(key,tab).get('course:s:topic-expanded'),new Set(['1:topic']))
 const accountCitation={...hint,returnFocusKey:'pulse-citation:reply:1'}
 saveWorkspaceViews(key,new Map([['pulse-source',accountCitation]]),tab);assert.deepEqual(readWorkspaceViews(key,tab).get('pulse-source'),accountCitation)
 for(const invalid of [{...hint,text:'private source'},{...hint,sourceId:'x'.repeat(201)},{...hint,command:'publish'}]){saveWorkspaceViews(key,new Map([['pulse-source',invalid]]),tab);assert.equal(readWorkspaceViews(key,tab).size,0)}
})

test('chat source reload accepts only the stable citation focus reference',()=>{
 const tab=memory(),key=workspaceViewKey('owner','instructor'),hint={threadId:'thread',messageId:'reply',sourceId:'88888888-8888-4888-8888-888888888888',indexed:true,start:12,end:34,returnFocusKey:'pulse-citation:reply:1'}
 saveWorkspaceViews(key,new Map([['pulse-source',hint]]),tab);assert.deepEqual(readWorkspaceViews(key,tab).get('pulse-source'),hint)
 for(const value of [{...hint,returnFocusKey:'pulse-citation:reply:1:extra'},{...hint,returnFocusKey:'x'.repeat(201)},{...hint,response:'private source text'}]){saveWorkspaceViews(key,new Map([['pulse-source',value]]),tab);assert.equal(readWorkspaceViews(key,tab).size,0)}
})
test('saved AI key hints reopen a known form, panel or menu and never keep a typed key',()=>{
 const key=workspaceViewKey('teacher-a','instructor'),id='0123456789abcdef01234567'
 const kept=(name:string,value:unknown)=>{const tab=memory();saveWorkspaceViews(key,new Map([[name,value]]),tab);return readWorkspaceViews(key,tab).has(name)}
 for(const value of [null,'add:gemini','add:anthropic',...['rename','model','replace','workspace','account','disconnect'].flatMap(panel=>[`${panel}:${id}`,`${panel}:session`])])assert.equal(kept('ai-key-open',value),true,String(value))
 for(const value of ['','add:',`use:${id}`,id,'add:sk-synthetic-secret','replace:sk-synthetic-secret',`replace:${id}:sk-synthetic-secret`,`rename:${id} College key`,{provider:'gemini'},true])assert.equal(kept('ai-key-open',value),false,String(value))
 for(const value of [null,id,'session'])assert.equal(kept('ai-key-menu',value),true,String(value))
 for(const value of ['','sk-synthetic-secret',`${id}0`,`rename:${id}`,true])assert.equal(kept('ai-key-menu',value),false,String(value))
})
