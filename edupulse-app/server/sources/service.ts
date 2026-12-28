import {parseCitation} from '../../src/utils/referenceParsing.js'
import {bibliographicLabel} from '../../src/lib/rag/syllabusReferences.js'
import {discoverReference} from './discovery.js'
import {createHash,randomUUID} from 'node:crypto'
import {ApiError,type Identity} from '../contracts.js'
import {sandboxedExtract} from '../ingest/sandbox.js'
import {sniff} from '../ingest/formats.mjs'
import type {Extracted} from '../ingest/sandbox.js'
import {ingest,listDocuments,deleteDocument} from '../database.js'
import {chunkDocument,cleanText,evaluateQuality} from '../ingest/prepare.js'
import {lexicalRelevance,passageScores,sourceRelevance,TEACHING_EVIDENCE} from '../../src/lib/rag/rank.js'
import type {Evidence,SourceFocus} from '../../src/lib/rag/types.js'
import {sourceCommand,SOURCE_BYTES,SOURCE_TEXT,type SourceReference,type SourceSnapshot,type SourceStatus} from './contracts.js'
import {latestSnapshotForUrl,listSnapshots,readSnapshot,removeSnapshot,saveSnapshot,sourceKey} from './store.js'
import {catalogSourceUrl,downloadSource,sourceUrl} from './fetch.js'
import {searchWeb} from '../external/web.js'
import {readIndexedCitation} from '../rag/keyword.js'
import type {WebSearch} from '../../src/lib/rag/types.js'

export async function sourceManifest(identity:Identity,refs:SourceReference[]):Promise<SourceStatus[]>{
 const rows=await listSnapshots(identity,refs.map(sourceKey))
 return refs.map(reference=>{const key=sourceKey(reference),snapshot=rows.find(row=>row.reference_key===key),metadataOnly=snapshot&&catalogSnapshot(snapshot);return {reference,key,status:snapshot?'retained':reference.url?'unread':'attachment-needed',...(snapshot?{snapshot,...(metadataOnly?{metadataOnly:true,message:snapshot.warnings.join(' ')||'This saved catalog or search listing is metadata only. Its text is excluded from teaching evidence.'}:{})}:{message:reference.url?'This link has not been read.':'Citation metadata only. Attach a readable copy to use this book as evidence.'})}})
}
const catalogSnapshot=(snapshot:Pick<SourceSnapshot,'mime'|'url'|'name'>)=>snapshot.name==='catalog-metadata.txt'||snapshot.mime.includes('html')&&catalogSourceUrl(snapshot.url)
async function retain(identity:Identity,reference:SourceReference,bytes:Uint8Array,name:string,url:string,signal:AbortSignal,parsed?:Extracted){
 if(bytes.length>SOURCE_BYTES||!bytes.length)throw new ApiError(413,'SOURCE_TOO_LARGE','Attach a non-empty PDF, DOCX, HTML or text copy up to 2 MB.')
 if(!/\.(?:pdf|docx|html?|txt|md)$/i.test(name))throw new ApiError(400,'SOURCE_FORMAT','Use a readable PDF, DOCX, HTML or text source.')
 const extracted=parsed||(await sandboxedExtract(bytes,name,signal)).extracted
 signal.throwIfAborted()
 const clean=cleanText(extracted.text).text,quality=evaluateQuality(clean)
 if(clean.length<80||quality.grade==='unusable')throw new ApiError(422,'SOURCE_UNREADABLE','No usable source text was found. A scanned or protected book needs a searchable text-layer copy or manually supplied text before it can support citations.')
 const truncated=clean.length>SOURCE_TEXT,text=clean.slice(0,SOURCE_TEXT)
 const parsedCitation=parseCitation(reference.title),detected=extractedReference(extracted,name,url)
 const citation:SourceReference={...reference,title:parsedCitation.title===reference.url?detected.title:parsedCitation.title||reference.title,authors:reference.authors||parsedCitation.authors||detected.authors,year:reference.year||parsedCitation.year||detected.year,publisher:reference.publisher||parsedCitation.publisher||detected.publisher}
 // Retain original bytes; the extraction limit is explicit and never called full-book coverage.
 const snapshot:SourceSnapshot={id:randomUUID(),reference_key:sourceKey(reference),reference:citation,url,sha256:createHash('sha256').update(bytes).digest('hex'),name:name.replace(/[\\/]/g,'_'),mime:extracted.mime,size:bytes.length,text,base64:Buffer.from(bytes).toString('base64'),pages:extracted.pageTexts.length,truncated,created_at:new Date().toISOString(),warnings:[...quality.warnings.slice(0,4),...(truncated?['Only the first 150,000 extracted characters are searchable. The original copy is retained.']:[])]}
 signal.throwIfAborted();return saveSnapshot(identity,snapshot)
}
const fileExtension=(mime:string)=>mime==='application/pdf'?'pdf':mime.includes('wordprocessingml')?'docx':mime.includes('html')?'html':'txt'
function decodeUpload(base64:string){const bytes=Buffer.from(base64,'base64');if(bytes.toString('base64')!==base64)throw new ApiError(400,'SOURCE_FORMAT','The uploaded file encoding is invalid.');return bytes}

/** Keep the bytes that produced a reviewed, searchable library extract. */
export async function retainLibraryOriginal(identity:Identity,input:{title:string;fileName?:string;text:string;original:string},signal:AbortSignal){
 if(!['admin','instructor'].includes(identity.role))throw new ApiError(403,'FORBIDDEN','This account cannot archive original library files.')
 if(!input.fileName)throw new ApiError(400,'SOURCE_FORMAT','An original file name is required.')
 const bytes=decodeUpload(input.original),name=input.fileName.replace(/[\\/]/g,'_')
 if(bytes.length>SOURCE_BYTES)throw new ApiError(413,'SOURCE_TOO_LARGE','Original library files must be 2 MB or smaller.')
 let mime
 try{mime=sniff(bytes,name).mime}catch{throw new ApiError(400,'SOURCE_FORMAT','The retained file does not match a supported original document format.')}
 const text=cleanText(input.text).text
 if(text.length<80||evaluateQuality(text).grade==='unusable')throw new ApiError(422,'SOURCE_UNREADABLE','The file needs at least 80 characters of usable reviewed text to keep its original citation.')
 const pages=[...text.matchAll(/^\[\[(?:Page|Slide) (\d+)\]\]$/gm)].length
 const reference:SourceReference={kind:'book',title:input.title,url:'',authors:'',year:'',publisher:''}
 const sha256=createHash('sha256').update(bytes).digest('hex')
 signal.throwIfAborted()
 const snapshot=await saveSnapshot(identity,{id:randomUUID(),reference_key:sourceKey(reference),reference,url:'',sha256,name,mime,size:bytes.length,text,base64:input.original,pages:Math.min(pages,300),truncated:false,created_at:new Date().toISOString(),warnings:[]})
 return {id:snapshot.id,sha256:snapshot.sha256,readAt:snapshot.created_at,reference:snapshot.reference,truncated:snapshot.truncated,url:''}
}
export function extractedReference(extracted:Extracted,name:string,url=''):SourceReference {
 const field=(key:string,max=500)=>typeof extracted.meta[key]==='string'?(extracted.meta[key] as string).trim().slice(0,max):''
 return {kind:url?'link':'book',title:field('title')||name.replace(/\.[^.]+$/,'').slice(0,500),authors:field('author',1000),year:field('year',40),publisher:field('publisher'),url,...(field('doi')?{doi:field('doi',300)}:{}),...(field('isbn')?{isbn:field('isbn',80)}:{})}
}
const metadataGaps=(reference:SourceReference)=>['authors','year','publisher'].filter(key=>!reference[key as keyof SourceReference])
/** Candidate pages for a reference: trusted academic and institutional results only; never the unreadable link again. */
export async function referenceCandidates(reference:SourceReference,signal:AbortSignal,search:WebSearch=(query,abort)=>searchWeb(query,abort)){
 const query=[parseCitation(reference.title).title||reference.title,reference.authors].filter(Boolean).join(' ').slice(0,300)
 const result=await search(query,signal),seen=new Set<string>(),original=reference.url.trim()
 const candidates=result.evidence.filter(item=>item.url&&/^https:\/\//i.test(item.url)&&item.url!==original&&!/(^|\.)(?:wikipedia|wikimedia)\.org$/i.test(new URL(item.url).hostname)&&!seen.has(item.url)&&seen.add(item.url)).slice(0,5).map(item=>({title:item.title.slice(0,300),url:item.url!,snippet:item.text.replace(/\s+/g,' ').trim().slice(0,280)}))
 return {candidates,...(result.warning?{warning:result.warning}:{}),...(candidates.length?{}:{message:'No other public page was found for this reference. Attach a readable copy instead.'})}
}
export async function executeSources(identity:Identity,body:unknown,signal:AbortSignal,download=downloadSource,discover=discoverReference,search?:WebSearch){
 const command=sourceCommand.parse(body)
 if(command.operation==='indexed-citation'){
  const source=await readIndexedCitation(identity,command.id,signal)
  if(!source)throw new ApiError(404,'SOURCE_NOT_FOUND','This cited passage is no longer available for the current account.')
  return {source}
 }
 if(command.operation==='open'){
  if(identity.role==='guest')throw new ApiError(401,'SIGN_IN_REQUIRED','Sign in to open a private source.')
  const snapshot=await readSnapshot(identity,command.id,true);return {name:snapshot.name,mime:snapshot.mime,base64:snapshot.base64,sha256:snapshot.sha256}
 }
 if(!['instructor','admin'].includes(identity.role))throw new ApiError(403,'FORBIDDEN','Only instructors and the system admin can manage retained teaching sources.')
 if(command.operation==='index'){
  const snapshot=await readSnapshot(identity,command.id)
  if(catalogSnapshot(snapshot))throw new ApiError(422,'SOURCE_METADATA_ONLY','Catalog and search listings cannot be indexed as teaching content. Attach a readable source instead.')
  const report=await ingest(identity,{title:snapshot.reference.title.slice(0,160),text:snapshot.text,sourceType:snapshot.mime==='application/pdf'?'pdf':snapshot.mime.includes('wordprocessingml')?'docx':snapshot.mime.includes('html')?'html':'text',fileName:snapshot.name,course:command.course,source:{id:snapshot.id,sha256:snapshot.sha256,readAt:snapshot.created_at,reference:snapshot.reference,truncated:snapshot.truncated,url:snapshot.url}},signal)
  return {indexed:true,documentId:report.id,duplicate:report.duplicate,chunks:report.chunks,searchMode:report.searchMode}
 }
 if(command.operation==='import-file'||command.operation==='import-link'){
  const url=command.operation==='import-link'?sourceUrl(command.url).href:''
  const existing=url?await latestSnapshotForUrl(identity,url):null
  if(existing){const metadataOnly=catalogSnapshot(existing);return {reference:existing.reference,snapshot:metadataOnly?null:(await sourceManifest(identity,[existing.reference]))[0]!.snapshot,missing:metadataGaps(existing.reference),reused:true,...(metadataOnly?{message:'Catalog or search metadata only. Attach readable teaching contents before using this source as evidence.'}:{})}}
  const response=command.operation==='import-link'?await download(url,signal,{allowCatalog:true}):null
  const bytes=response?response.bytes:decodeUpload((command as Extract<typeof command,{operation:'import-file'}>).base64)
  const name=command.operation==='import-file'?command.name:`source.${fileExtension(response!.mime)}`
  if(!bytes.length||bytes.length>SOURCE_BYTES)throw new ApiError(413,'SOURCE_TOO_LARGE','Attach a non-empty readable source up to 2 MB.')
  const {extracted}=await sandboxedExtract(bytes,name,signal),reference=extractedReference(extracted,command.operation==='import-file'?name:new URL(response!.url).hostname,url)
  const snapshot=response?.metadataOnly?null:await retain(identity,reference,bytes,name,response?.url||'',signal,extracted)
  return {reference,snapshot,missing:metadataGaps(reference),titleOrigin:extracted.meta.title?extracted.meta.titleOrigin||'document metadata':url?'source URL':'file name',...(response?.metadataOnly?{message:'Catalog or search metadata only. Attach readable teaching contents before using this source as evidence.'}:{})}
 }
 if(command.operation==='locate'){
  const matches=[]
  for(const id of [...new Set(command.ids)]){
   const snapshot=await readSnapshot(identity,id)
   if(catalogSnapshot(snapshot))continue
   for(const chunk of await wholeReference(snapshot.text)){
    const exactIndex=chunk.text.toLowerCase().indexOf(command.text.toLowerCase()),exact=exactIndex>=0
    const score=exact?1:lexicalRelevance(command.text,chunk.text)
    const sentences=[...chunk.text.matchAll(/[^.!?\n]+(?:[.!?]+|$)/g)].map(match=>({start:match.index,end:match.index!+match[0].length,score:lexicalRelevance(command.text,match[0])})).sort((a,b)=>b.score-a.score)
    const highlight=exact?{start:exactIndex,end:exactIndex+command.text.length}:{start:sentences[0]?.start||0,end:sentences[0]?.end||chunk.text.length}
    if(score>=0.12)matches.push({id:snapshot.id,title:snapshot.reference.title,text:chunk.text,page:chunk.page,section:chunk.section,score,exact,highlight,sha256:snapshot.sha256,readAt:snapshot.created_at,truncated:snapshot.truncated})
   }
  }
  return {matches:matches.sort((a,b)=>b.score-a.score).slice(0,3),message:'Passages are selected from your retained copies by text overlap. A match is possible source context, not proof that every generated claim is supported.'}
 }
 if(command.operation==='review'){const {base64:_base64,...snapshot}=await readSnapshot(identity,command.id);return snapshot}
 if(command.operation==='remove'){
  await readSnapshot(identity,command.id)
  for(const doc of await listDocuments(identity))if((doc.quality.source as {id?:string}|undefined)?.id===command.id)await deleteDocument(identity,doc.id)
  return removeSnapshot(identity,command.id)
 }
 if(command.operation==='evidence')return retainedSourceEvidence(identity,command.references,command.focus)
 if(command.operation==='list')return {sources:await sourceManifest(identity,command.references)}
 if(command.operation==='candidates')return referenceCandidates(command.reference,signal,search)
 if(command.operation==='attach-link'){
  const response=await download(sourceUrl(command.url).href,signal,{allowCatalog:true})
  if(response.metadataOnly)throw new ApiError(422,'SOURCE_METADATA_ONLY','That page is a catalog or search listing, not readable teaching text. Choose another page or attach a readable copy.')
  await retain(identity,command.reference,response.bytes,`source.${fileExtension(response.mime)}`,response.url,signal)
  return {sources:await sourceManifest(identity,[command.reference])}
 }
 if(command.operation==='attach'){
  const bytes=decodeUpload(command.base64)
  await retain(identity,command.reference,bytes,command.name,'',signal)
  return {sources:await sourceManifest(identity,[command.reference])}
 }
 const sources=await sourceManifest(identity,command.references)
 for(const source of sources){
  signal.throwIfAborted()
  if(source.snapshot&&!command.refresh)continue
  try{
   if(!source.reference.url){
    const found=await discover(source.reference,signal)
    if(!found.candidate){source.status='unavailable';source.message=found.warning;continue}
    const candidate=found.candidate
    const reference:SourceReference={kind:source.reference.kind,title:candidate.title,authors:candidate.authors.join(', '),year:'',publisher:'',url:candidate.url}
    const text=['# Catalog record - metadata only',`## ${candidate.title}`,`**Authors:** ${candidate.authors.join(', ')||'Not supplied'}`,`**Catalog year:** ${candidate.year||'Not supplied'}${candidate.source==='Open Library'?' (first publication; edition not verified)':''}`,`**Catalog venue/publisher:** ${candidate.venue||'Not supplied'}`,`**Identifier:** ${candidate.identifier}`,`**Catalog:** [${candidate.source}](${candidate.url})`,'## Review note',found.warning,'## Original syllabus citation',bibliographicLabel(source.reference)].join('\n\n')
    const bytes=Buffer.from(text),snapshot:SourceSnapshot={id:randomUUID(),reference_key:source.key,reference,url:candidate.url,sha256:createHash('sha256').update(bytes).digest('hex'),name:'catalog-metadata.txt',mime:'text/plain',size:bytes.length,text,base64:bytes.toString('base64'),pages:0,truncated:false,created_at:new Date().toISOString(),warnings:[found.warning]}
    Object.assign(source,{status:'retained',metadataOnly:true,snapshot:await saveSnapshot(identity,snapshot),message:found.warning})
    continue
   }
   const response=await download(source.reference.url,signal,{allowCatalog:true})
   const snapshot=await retain(identity,source.reference,response.bytes,`source.${fileExtension(response.mime)}`,response.url,signal)
   Object.assign(source,{status:'retained',snapshot,...(response.metadataOnly?{metadataOnly:true,message:'Catalog/search listing retained as metadata only; it is excluded from teaching evidence.'}:{metadataOnly:false,message:undefined})})
  }catch(failure){signal.throwIfAborted();source.message=failure instanceof ApiError?failure.message:'The source could not be read. Its link or metadata alone was not used as teaching evidence.';source.status=source.snapshot?'retained':'unavailable'}
 }
 return {sources}
}

/** Every passage of a retained reference, however long it is: nothing here is stored or indexed. */
const wholeReference=(text:string)=>chunkDocument(text,900,120,Infinity)
/** Deterministic passage selection from immutable private snapshots; no embeddings or paid model. */
export async function retainedSourceEvidence(identity:Identity,refs:SourceReference[],focus:SourceFocus|string,open=readSnapshot){
 const {topics,outcomes}=typeof focus==='string'?{topics:[focus],outcomes:''}:focus
 const manifest=await sourceManifest(identity,refs),usable=manifest.filter(source=>source.snapshot&&!source.metadataOnly),failed:string[]=[]
 // One reference that cannot be read must not cost the lesson its other references.
 const read=async(source:SourceStatus)=>{
  try{const snapshot=await open(identity,source.snapshot!.id);return (await wholeReference(snapshot.text)).map(chunk=>({snapshot,chunk}))}
  catch(failure){if(failure instanceof ApiError&&[401,403].includes(failure.status))throw failure;failed.push(source.reference.title);return []}
 }
 const passages:Awaited<ReturnType<typeof read>>=[]
 for(let i=0;i<usable.length;i+=4)passages.push(...(await Promise.all(usable.slice(i,i+4).map(read))).flat())
 const scores=passageScores(topics,outcomes,passages.map(({chunk})=>chunk.text)),perSource=new Map<string,number>()
 const evidence:Evidence[]=passages.map((passage,index)=>({...passage,score:scores[index]!}))
  .filter(({chunk})=>sourceRelevance(topics,outcomes,chunk.text)>=TEACHING_EVIDENCE.relevance).sort((a,b)=>b.score-a.score)
  .filter(({snapshot})=>{const taken=perSource.get(snapshot.id)||0;perSource.set(snapshot.id,taken+1);return taken<TEACHING_EVIDENCE.passages}).slice(0,12)
  .map(({snapshot,chunk,score})=>({id:`retained:${snapshot.id}:${chunk.index}`,documentId:snapshot.id,title:snapshot.reference.title,text:chunk.text,page:chunk.page,section:chunk.section,flagged:chunk.flagged,origin:'private',method:'provided',url:snapshot.url||undefined,rrf:score,relevance:score,query:topics.join('; '),retained:{id:snapshot.id,sha256:snapshot.sha256,readAt:snapshot.created_at,reference:snapshot.reference,truncated:snapshot.truncated}}))
 const warning=[usable.length<manifest.length&&'Some syllabus references have no retained teaching text or are catalog/search listings. Those entries are listed separately and were not used as evidence.',failed.length&&`Not read for this draft: ${failed.join('; ').slice(0,300)}. Open the reference and attach a readable copy.`].filter(Boolean).join(' ')
 return {evidence,warning:warning||undefined}
}
