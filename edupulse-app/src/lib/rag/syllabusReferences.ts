import {repairReferenceEntries} from '../../utils/referenceParsing.js'
import {weekSections} from '../../utils/outlineSections.js'
export type SyllabusReference = { kind:'book'|'link'; title:string; url:string; authors:string; year:string; publisher:string; doi?:string; isbn?:string }
const text=(value:unknown)=>typeof value==='string'?value.trim():''
export function referenceToken(ref:SyllabusReference) {
 if(ref.url){try{const url=new URL(ref.url);url.hash='';return 'url:'+url.href}catch{return 'url:'+ref.url}}
 return 'book:'+JSON.stringify([ref.title,ref.authors,ref.year,ref.publisher].map(value=>value.toLowerCase().replace(/\s+/g,' ').trim()))
}
// A corrected author/edition is a new citation association, never silently reused
// with a copy retained under older bibliographic details.
export const referenceSnapshotToken=(ref:SyllabusReference)=>JSON.stringify([referenceToken(ref),ref.kind,ref.title,ref.authors,ref.year,ref.publisher,...(ref.doi||ref.isbn?[ref.doi||'',ref.isbn||'']:[])])
export function collectSyllabusReferences(syllabus:Record<string,any>,week?:number):SyllabusReference[] {
 const refs:SyllabusReference[]=[], seen=new Set<string>()
 const add=(value:any,kind:'book'|'link')=>{
  if(!value)return
  const raw=typeof value==='string'?value:''
  const ref:SyllabusReference={kind,title:text(value.title)||text(value.name)||raw,url:text(value.url)||(/^https?:\/\//i.test(raw)?raw:''),authors:Array.isArray(value.authors)?value.authors.map(text).filter(Boolean).join(', '):text(value.authors),year:String(value.year||'').trim(),publisher:text(value.publisher)}
  if(text(value.doi))ref.doi=text(value.doi)
  if(text(value.isbn))ref.isbn=text(value.isbn)
  if(!ref.title)ref.title=ref.url
  if(!ref.title)return
  const key=referenceToken(ref);if(seen.has(key))return;seen.add(key);refs.push(ref)
 }
 const listed=[...syllabus.books||[],...syllabus.references?.books||[]].map(book=>typeof book==='string'?{title:book}:book)
 // A title typed or read by the instructor is complete; only lines cut from a file need repair.
 const books=[...repairReferenceEntries(listed.filter(book=>!book?.added)),...listed.filter(book=>book?.added)]
 const links=[...syllabus.onlineReferences||[],...syllabus.references?.onlineReferences||[]].map(link=>typeof link==='string'?{title:link,url:link}:{...link})
 const attached=new Set<any>()
 for(const link of links){
  if(!link||String(link.title||'').trim()!==String(link.url||'').trim())continue
  let host='';try{host=new URL(link.url).hostname.replace(/^www\./,'').split('.')[0]||''}catch{continue}
  const book=books.find(book=>book&&!book.url&&/[-:]$/.test(book.title)&&host.length>=4&&book.title.toLowerCase().startsWith(host.toLowerCase()))
  if(book){link.title=book.title.replace(/[-:]+$/,'').trim();attached.add(book)}
 }
 for(const book of books)if(!attached.has(book))add(book,'book')
 for(const link of links)add(link,'link')
 if(Array.isArray(syllabus.references))for(const link of syllabus.references)add(link,'link')
 for(const row of syllabus.courseOutline||[])if(week===undefined||row.week===week)
  for(const section of weekSections(row))for(const resource of section.resources||[])add(resource,'link')
 if(refs.length>80)throw new Error('This source view supports up to 80 distinct references. Split the syllabus source list before scanning; no references were silently omitted.')
 return refs
}
export type ReferenceRow = { reference:{title:string}; status:string; snapshot?:unknown; metadataOnly?:boolean }
export const readingLabel=({done,total}:{done:number;total:number})=>`Reading ${total} ${total===1?'reference':'references'} (${done} of ${total})`
/** What came of reading a syllabus's references: which have readable text, which are only a listing of a book, and which could not be opened. */
export function referenceReport(rows:ReferenceRow[]) {
 const titles=(test:(row:ReferenceRow)=>boolean)=>rows.filter(test).map(row=>row.reference.title)
 const hasText=(row:ReferenceRow)=>Boolean(row.snapshot&&!row.metadataOnly),listed=(row:ReferenceRow)=>!hasText(row)&&Boolean(row.metadataOnly||row.status==='attachment-needed')
 const readable=titles(hasText),listings=titles(listed),unopened=titles(row=>!hasText(row)&&!listed(row))
 const text=[`${readable.length} of ${rows.length} ${rows.length===1?'reference':'references'} can be read.`,
  listings.length&&`${listings.length} ${listings.length===1?'is a book listing':'are book listings'} without text.`,
  unopened.length&&`${unopened.length} could not be opened.`].filter(Boolean).join(' ')
 return {readable,listings,unopened,text}
}
export function bibliographicLabel(ref:Partial<SyllabusReference>) {
 return [ref.authors,ref.year?`(${ref.year})`:null,ref.title,ref.publisher,ref.doi?`DOI: ${ref.doi}`:null,ref.isbn?`ISBN: ${ref.isbn}`:null].filter(Boolean).join('. ')
}

/** Remove a citation association from this syllabus, not its reusable private source copy. */
export function removeSyllabusReference(syllabus:Record<string,any>,reference:SyllabusReference){
 const key=referenceToken(reference)
 const filter=(rows:any[],kind:'book'|'link')=>(rows||[]).filter(value=>{const normalized=collectSyllabusReferences(kind==='book'?{books:[value]}:{onlineReferences:[value]})[0];return !normalized||referenceToken(normalized)!==key})
 return {...syllabus,books:filter(syllabus.books,'book'),onlineReferences:filter(syllabus.onlineReferences,'link'),...(Array.isArray(syllabus.references)?{references:filter(syllabus.references,'link')}:syllabus.references?{references:{...syllabus.references,books:filter(syllabus.references.books,'book'),onlineReferences:filter(syllabus.references.onlineReferences,'link')}}:{})}
}
export function addSyllabusReference(syllabus:Record<string,any>,reference:SyllabusReference){
 const updated=removeSyllabusReference(syllabus,reference),{kind,...entry}=reference,field=kind==='book'?'books':'onlineReferences'
 return {...updated,[field]:[...updated[field].filter((value:any)=>typeof value==='string'?value.trim():value?.title||value?.url),entry]}
}
/** The references that were added in the class. The approved syllabus file does not list them. */
export function addedReferenceTokens(syllabus:Record<string,any>):Set<string>{
 const added=(rows:any)=>(Array.isArray(rows)?rows:[]).filter(value=>value?.added)
 return new Set([...added(syllabus.books).flatMap(book=>collectSyllabusReferences({books:[book]})),...added(syllabus.onlineReferences).flatMap(link=>collectSyllabusReferences({onlineReferences:[link]}))].map(referenceToken))
}
/** Adds a reference in the class and marks it, unless the approved file already lists the same one. */
export function addClassReference(syllabus:Record<string,any>,reference:SyllabusReference){
 const key=referenceToken(reference),listed=!addedReferenceTokens(syllabus).has(key)&&collectSyllabusReferences(syllabus).some(row=>referenceToken(row)===key)
 return addSyllabusReference(syllabus,listed?reference:{...reference,added:true} as SyllabusReference)
}
