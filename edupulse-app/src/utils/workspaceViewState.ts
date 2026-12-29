type SourceSelection={section:number;start:number;end:number;signature:string}
type ChatSourceView={threadId:string|null;messageId:string;sourceId:string;indexed?:true;start?:number;end?:number;returnFocusKey?:string}
type StaffLoadView={kind:'assign';instructor:string;course?:string}|{kind:'edit'|'inspect';instructor:string;load:string}
type LoadInspection={key:string;instructor:string}
type ViewValue=ChatSourceView|SourceSelection|StaffLoadView|LoadInspection|string|number|boolean|null|Set<string|number>
type TabStorage=Pick<Storage,'getItem'|'setItem'>
const LIMIT=65_536,MAX_ENTRIES=200
const storage=()=>{try{return sessionStorage}catch{return null}}
export const workspaceViewKey=(owner:string,role:string)=>`edupulse-view-v1:${encodeURIComponent(owner)}:${encodeURIComponent(role||'guest')}`

/** Opt-in navigation references only. Response caches, editor content and commands stay out. */
function valid(key:unknown,value:unknown):value is ViewValue {
  if(typeof key!=='string'||key.length>400)return false
  const id=(item:unknown)=>typeof item==='string'&&item.length<=200
  if (key === 'pulse-class-list-review') return value === true
  if(key==='pulse-source'){
    if(value===null)return true
    if(!value||typeof value!=='object'||Array.isArray(value))return false
    const hint=value as Record<string,unknown>
    const keys=Object.keys(hint).sort().join(',')
    const returnFocusKey=hint.returnFocusKey===undefined||typeof hint.returnFocusKey==='string'&&/^pulse-citation:[^:]{1,100}:\d{1,2}$/.test(hint.returnFocusKey)
    const base=(hint.threadId===null||id(hint.threadId))&&id(hint.messageId)&&id(hint.sourceId)
    if(keys==='messageId,sourceId,threadId')return base
    if(keys==='messageId,returnFocusKey,sourceId,threadId')return base&&returnFocusKey
    if(!returnFocusKey||!base||hint.indexed!==true||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(String(hint.sourceId)))return false
    return ['indexed,messageId,sourceId,threadId','indexed,messageId,returnFocusKey,sourceId,threadId','end,indexed,messageId,sourceId,start,threadId','end,indexed,messageId,returnFocusKey,sourceId,start,threadId'].includes(keys)&&(!('start'in hint)||Number.isInteger(hint.start)&&Number.isInteger(hint.end)&&Number(hint.start)>=0&&Number(hint.end)<=150000&&Number(hint.end)>Number(hint.start)&&Number(hint.end)-Number(hint.start)<=400)
  }
  if(/^source-inspector:.+:(?:retained|original)$/.test(key))return value===null||id(value)
  if(/^source-inspector:.+/.test(key)){
   if(value===null)return true
   if(!value||typeof value!=='object'||Array.isArray(value))return false
   const item=value as Record<string,unknown>
   return ['end,section,signature,start','end,input,section,signature,start'].includes(Object.keys(item).sort().join(','))&&(!('input' in item)||item.input===true)&&['section','start','end'].every(field=>Number.isInteger(item[field])&&Number(item[field])>=0)&&Number(item.section)<=100&&Number(item.end)<=150000&&Number(item.end)>Number(item.start)&&Number(item.end)-Number(item.start)<=2000&&typeof item.signature==='string'&&/^\d{1,10}$/.test(item.signature)
  }
  if(/^topic-work:[a-f0-9]{32}:expanded$/.test(key))return typeof value==='boolean'
  if(/^delivered-assessment:.+:[a-f0-9]{32}:[a-f0-9]{32}:view$/.test(key))return value==='form'||value==='key'||value==='scores'
  if(/^delivered-assessment:.+:[a-f0-9]{32}:[a-f0-9]{32}:review$/.test(key))return value===null||(typeof value==='string'&&/^[a-f0-9-]{36}$/.test(value))
  if(/^class-syllabus-file:.+$/.test(key))return value===null||id(value)&&/:[a-f0-9]{64}$/.test(String(value))
  if(/^syllabus-(?:reader|share|delete|suspend|adopt)$/.test(key))return value===null||id(value)
  if(/^record-popover:.{1,300}$/.test(key))return typeof value==='boolean'
  if(/^load-schedule:.{1,200}$/.test(key))return typeof value==='boolean'
  if(/^monitoring-followup:/.test(key))return typeof value==='boolean'
  if(/^monitoring-(?:detail|roster-member):/.test(key))return value===null||id(value)
  if(/^monitoring-roster-action:/.test(key))return value===null||['edit','suspend','resume','remove'].includes(value as string)
  if(/^monitoring-roster-menu:/.test(key))return value===null||id(value)
  if(/^monitoring-roster-status:/.test(key))return ['all','active','suspended'].includes(value as string)
  if(/^monitoring-roster-page:/.test(key))return value===0||value===1
  if(/^monitoring-roster-add:/.test(key))return typeof value==='boolean'
  if(/^monitoring-menu:/.test(key))return value===null||value==='delivery'||value==='results'
  if(key==='academic-term')return typeof value==='string'&&(/^(all|unspecified)$/.test(value)||/^20\d{2}-20\d{2}\|(1st Semester|2nd Semester|Summer)$/.test(value))
  if(/^staff-course-load:/.test(key)){
    if(value===null)return true
    if(!value||typeof value!=='object'||Array.isArray(value))return false
    const hint=value as Record<string,unknown>, fields=Object.keys(hint).sort().join(',')
    if(!id(hint.instructor))return false
    if(hint.kind==='assign')return fields==='instructor,kind'||(fields==='course,instructor,kind'&&id(hint.course))
    return (hint.kind==='edit'||hint.kind==='inspect')&&fields==='instructor,kind,load'&&id(hint.load)
  }
  if(/^dean-(?:table-inspect|instructor-course):/.test(key)){
    if(value===null)return true
    if(!value||typeof value!=='object'||Array.isArray(value))return false
    const hint=value as Record<string,unknown>
    return Object.keys(hint).sort().join(',')==='instructor,key'&&id(hint.instructor)&&id(hint.key)
  }
  if(/^dean-(?:assign-course|scan-block|scan-meeting):/.test(key))return value===null||id(value)
  if(/^dean-(?:catalog-(?:action|menu)|instructor-(?:action|menu)|detail:records):20\d{2}-20\d{2}\|(1st Semester|2nd Semester|Summer)$/.test(key))return value===null||typeof value==='string'&&id(value)
  if(/^dean-detail:(?:records|instructors|students)$/.test(key))return value===null||(typeof value==='string'&&id(value)&&(/^(?:block|course|instructor|student):.+$/.test(value)||['students','blocks','years','faculty'].includes(value)))
  if(/^dean-course-(?:inspect|reader):.+$/.test(key))return value===null||id(value)
  if(key==='dean-catalog-action')return value===null||value==='add'||typeof value==='string'&&id(value)&&/^(?:edit|suspend|reactivate|remove):.+$/.test(value)
  if(key==='dean-catalog-menu'||key==='dean-instructor-menu')return value===null||id(value)
  if(key==='dean-instructor-action')return value===null||value==='add'||typeof value==='string'&&id(value)&&/^(?:edit|suspended|active|removed):.+$/.test(value)
  if(key==='dean-course-edit')return value===null||id(value)
  if(key==='layout-overlay')return value===null||['search','account','notifications','roles','language','mobile'].includes(value as string)
  if(key==='course-location'||/^course:.+:(?:reader|delivery|revision|delivery-settings|hide-delivery|remove-draft|versions|version|schedule-block|class-list|block-menu)$/.test(key)||/^academic-reader:.+$/.test(key))return value===null||id(value)
  if(/^course:.+:class-list-tab$/.test(key))return value==='upload'||value==='directory'
  // Classroom-style class space: the class last opened (the Course station reopens it), collapsed weeks, the Scores block.
  if(key==='class-location'||/^class:.+:scores-block$/.test(key))return value===null||id(value)
  if(/^class:.+:code-(?:display|menu)$/.test(key))return typeof value==='boolean'
  if(/^class:.+:code-confirm$/.test(key))return value===null||value==='regenerate'||value==='disable'
  if(/^class:.+:stream-(?:composer|menu|delete|item-menu|topic-reader)$/.test(key)||/^course:.+:week-editor$/.test(key))return value===null||id(value)
  if(/^class:.+:topic-tab:.+$/.test(key))return value === 'materials' || value === 'assessments'
  if(/^class:.+:stream-topics$/.test(key))return value instanceof Set&&value.size<=200&&[...value].every(topic=>id(topic)&&/^(?:[1-9]|[1-4]\d|5[0-2]):.+$/.test(String(topic)))
  if(/^course:.+:weeks-collapsed$/.test(key))return value instanceof Set&&value.size<=52&&[...value].every(item=>Number.isInteger(item)&&Number(item)>=1&&Number(item)<=52)
  if(/^course:.+:expanded$/.test(key))return value instanceof Set&&value.size<=52&&[...value].every(item=>Number.isInteger(item)&&Number(item)>=1&&Number(item)<=52)
  if(/^course:.+:topic-expanded$/.test(key))return value instanceof Set&&value.size<=200&&[...value].every(id)
  if(/^course:.+:selected$/.test(key))return value instanceof Set&&value.size<=200&&[...value].every(id)
  if(/^course:.+:type$/.test(key))return value===null||value==='assessment'
  if(/^course:.+:mode$/.test(key)||/^publication:.+:mode$/.test(key))return value===null||value==='document'||value==='presentation'
  if(/^slide:.+$/.test(key))return Number.isInteger(value)&&Number(value)>=0&&Number(value)<=1000
  if(/^syllabus-(?:sources-open|source-add):.+$/.test(key))return typeof value==='boolean'
  if(/^syllabus-source-(?:reader|menu|link):.+$/.test(key))return value===null||id(value)
  if(/^draft-passage:.+$/.test(key))return typeof value==='boolean'
  // Saved AI keys: the open form, panel or menu, by provider or key id. What is typed in it never comes here.
  if(key==='ai-key-open')return value===null||typeof value==='string'&&/^(?:add:[a-z]{2,20}|(?:rename|model|replace|workspace|account|disconnect):(?:[a-f0-9]{24}|session))$/.test(value)
  if(key==='ai-key-menu')return value===null||typeof value==='string'&&/^(?:[a-f0-9]{24}|session)$/.test(value)
  return false
}

export function readWorkspaceViews(key:string,tab:TabStorage|null=storage()):Map<string,ViewValue> {
  try {
    const raw=tab?.getItem(key)
    if(!raw||new TextEncoder().encode(raw).length>LIMIT)return new Map()
    const saved=JSON.parse(raw)
    if(saved?.version!==1||!Array.isArray(saved.entries)||saved.entries.length>MAX_ENTRIES)return new Map()
    const entries=saved.entries.flatMap((entry:unknown)=>{
      if(!Array.isArray(entry)||entry.length!==2)return []
      const [name,stored]=entry,value=stored&&typeof stored==='object'&&Array.isArray(stored.set)?new Set(stored.set):stored
      return valid(name,value)?[[name,value] as [string,ViewValue]]:[]
    })
    return new Map(entries)
  }catch{return new Map()}
}

export function saveWorkspaceViews(key:string,views:Map<string,unknown>,tab:TabStorage|null=storage()) {
  try {
    const entries=[...views].filter(([name,value])=>valid(name,value)).slice(-MAX_ENTRIES).map(([name,value])=>[name,value instanceof Set?{set:[...value]}:value])
    let raw=JSON.stringify({version:1,entries})
    while(new TextEncoder().encode(raw).length>LIMIT&&entries.length){entries.shift();raw=JSON.stringify({version:1,entries})}
    tab?.setItem(key,raw)
  }catch{/* Storage denial must not break navigation. The in-memory view remains usable. */}
}
