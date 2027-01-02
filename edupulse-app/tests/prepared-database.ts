import {createHash,randomUUID} from 'node:crypto'
import {mkdir,readFile,readdir,rename,rm,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {PGlite} from '@electric-sql/pglite'

const CACHE='node_modules/.cache/edupulse-tests',MIGRATIONS='supabase/migrations'
let migrations:Promise<string>|undefined
const everyMigration=()=>migrations??=(async()=>{const hash=createHash('sha256');for(const name of (await readdir(MIGRATIONS)).sort())hash.update(name).update(await readFile(join(MIGRATIONS,name)));return hash.digest('hex')})()

/** A database that `build` fills once. Later calls start from a saved copy of it, about ten times faster.
 *  The copy is made again when the fixture that builds it or any migration changes. `build` must leave no
 *  role or session setting behind, because a copy starts a new session. */
export async function preparedDatabase(name:string,fixture:URL,build:(db:PGlite)=>Promise<unknown>){
 const key=createHash('sha256').update(await everyMigration()).update(await readFile(fixture)).digest('hex').slice(0,20),file=join(CACHE,`${name}-${key}.tar`)
 const saved=await readFile(file).catch(()=>null)
 if(saved){const db=new PGlite({loadDataDir:new Blob([saved])});await db.waitReady;return db}
 const db=new PGlite();await build(db)
 // The cache is a convenience: a read-only or full disk must not fail a test.
 try{
  await mkdir(CACHE,{recursive:true});const part=`${file}.${randomUUID()}`
  await writeFile(part,Buffer.from(await (await db.dumpDataDir('none')).arrayBuffer()));await rename(part,file)
  for(const old of await readdir(CACHE))if(old.startsWith(`${name}-`)&&old.endsWith('.tar')&&!file.endsWith(old))await rm(join(CACHE,old),{force:true})
 }catch{/* built again next time */}
 return db
}
