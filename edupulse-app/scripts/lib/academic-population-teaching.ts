import { workspaceData, WORKSPACE_BYTES } from '../../server/workspace.js'
import { weekSections } from '../../src/utils/outlineSections.js'
import { populationVersion, populationTerm, populationId, teachingItems } from './population-content.js'
import { populationSyllabusFile } from '../../src/utils/populationSyllabusFile.js'

/** Build new, retained teaching records while preserving all pre-existing content. */
export async function planTeaching(owner:any, workspace:any, courses:any[], now=new Date().toISOString()) {
 const data=structuredClone(workspace?.data||{syllabi:[],content:{},registrations:[]})
 const created:string[]=[], prepared:any[]=[]
 for(const course of courses){
  const syllabus=data.syllabi.find((s:any)=>
   (!course.teachingSyllabusId||s.id===course.teachingSyllabusId) &&
   s.courseCode===course.code && s.status==='active' && !s.suspended &&
   s.approvedFile && !populationSyllabusFile(s) &&
   s.localSyllabusReference?.academicYear===populationTerm.academic_year &&
   s.localSyllabusReference.sha256===s.approvedFile.sha256 &&
   s.courseInfo?.academicYear===populationTerm.academic_year &&
   /^(1|first)/i.test(s.courseInfo?.periodOffered||''))
  if(!syllabus)continue
  const planningId=populationId(owner.id,course.code,'planning')
  if(!prepared.length&&!data.syllabi.some((s:any)=>s.id===planningId)){
   const {approvedFile:_file,history:_history,...draft}=structuredClone(syllabus)
   data.syllabi.push({...draft,id:planningId,status:'drafted',version:1,courseDescription:`Planning notes and additional activities for ${course.title}.`,provenance:{populationVersion,method:'owner-authorized-planning-copy'}})
  }
  for(const row of syllabus.courseOutline){
   for(const section of weekSections(row)){
    const proposals=teachingItems(syllabus,row,section,now)
    for(const [id,item]of Object.entries(proposals)){
     if(!data.content[id]){data.content[id]=item;created.push(id)}
     else if(data.content[id].provenance?.populationVersion===populationVersion)created.push(id)
    }
   }
  }
  prepared.push({code:course.code,syllabus:syllabus.id,weeks:syllabus.courseOutline.map((r:any)=>r.week),blocks:course.blocks.map((b:any)=>b.block)})
 }
 // A resumed run may have prepared a new copy before discovering an explicit
 // management binding. Retire only that batch-authored, unbound copy.
 for(const s of data.syllabi){
  if(s.provenance?.populationVersion!==populationVersion||s.status!=='active'||!prepared.some(c=>c.code===s.courseCode&&c.syllabus!==s.id))continue
  s.status='archived';s.suspended=true
  for(const item of Object.values(data.content)as any[])if(item.syllabusId===s.id&&item.provenance?.populationVersion===populationVersion)item.status='hidden'
 }
 workspaceData.parse(data)
 const serialized=JSON.stringify(data)
 if(Buffer.byteLength(serialized)>WORKSPACE_BYTES-25000)throw Error(`Population teaching exceeds the safe workspace size (${Buffer.byteLength(serialized)} bytes); reduce newly authored content before saving.`)
 const published=structuredClone(data)
 for(const id of created)if(published.content[id].week<=5)published.content[id].status='published'
 workspaceData.parse(published)
 return {expectedRevision:Number(workspace?.revision||0),checked:data,published,created,prepared,bytes:Buffer.byteLength(serialized),populationVersion}
}
