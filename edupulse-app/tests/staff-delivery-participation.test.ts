import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import test from 'node:test'
import {semesterDatabase} from './semester-fixture'

test('staff get participation totals through ordinary and verified support views without opening raw scores', async()=>{
  const {db,ids,email,as}=await semesterDatabase()
  try {
    for (const migration of ['20261128102811_page_management_admin_support','20261201090000_staff_delivery_progress'])
      await db.exec(await readFile(`supabase/migrations/${migration}.sql`,'utf8'))
    await db.query("INSERT INTO public.edupulse_courses(id,syllabus_id,course_code,course_title,instructor_id,active,source_revision,academic_year,semester) VALUES ('course','syllabus','IT 102','Programming',$1,true,1,'2026-2027','1st Semester')",[ids[0]])
    // Seed confirmed roster rows directly. Enrollment write guards have their own integration tests.
    await db.exec('ALTER TABLE public.edupulse_enrollments DISABLE TRIGGER edupulse_guard_roster_membership')
    await db.query("INSERT INTO public.edupulse_enrollments(course_id,instructor_id,student_email,display_name,block_section,suspended) VALUES ('course',$1,$2,'Student','A',false),('course',$1,$3,'Second','A',false),('course',$1,$4,'Suspended','A',true)",[ids[0],email(3),email(5),email(1)])
    await db.exec('ALTER TABLE public.edupulse_enrollments ENABLE TRIGGER edupulse_guard_roster_membership')
    await db.query(`INSERT INTO public.edupulse_publications(id,course_id,instructor_id,workspace_item_id,week,type,title,content,source_version,release_at)
      VALUES ('material','course',$1,'m',1,'material','Reading','{}','v1',NULL),('assessment','course',$1,'a',1,'assessment','Quiz','{}','v2',NULL),
      ('future','course',$1,'f',1,'assessment','Future','{}','v1',now()+interval '1 day'),
      ('bin','course',$1,'b',1,'activity','Submit','{"submissionOnly":true}','v1',NULL)`,[ids[0]])
    await db.query(`INSERT INTO public.edupulse_attempts(publication_id,instructor_id,student_id,student_email,source_version,answers,score,max_score,is_test) VALUES
      ('assessment',$1,$2,$3,'v2','[]',0,5,false),('assessment',$1,$4,$5,'v1','[]',5,5,false),('assessment',$1,$4,$5,'v2','[]',5,5,true)`,[ids[0],ids[3],email(3),ids[5],email(5)])
    await db.query(`INSERT INTO public.edupulse_material_access(publication_id,instructor_id,student_id,student_email,is_test) VALUES
      ('material',$1,$2,$3,false),('material',$1,$4,$5,true),('material',$1,$6,$7,false)`,[ids[0],ids[3],email(3),ids[5],email(5),ids[1],email(1)])
    await db.query("UPDATE public.edupulse_attempts SET is_test=true WHERE student_id=$1 AND source_version='v2'",[ids[5]])
    await db.query("UPDATE public.edupulse_material_access SET is_test=true WHERE student_id=$1",[ids[5]])
    assert.equal((await db.query("SELECT id FROM public.edupulse_courses WHERE active")).rows.length,1)
    assert.equal((await db.query("SELECT id FROM public.edupulse_publications WHERE active AND (release_at IS NULL OR release_at<=now())")).rows.length,3)
    assert.equal((await db.query("SELECT course_id FROM public.edupulse_enrollments WHERE NOT suspended")).rows.length,2)
    const expected=[{publication_id:'assessment',block:'a',expected:2,completed:1},{publication_id:'material',block:'a',expected:2,completed:1}]
    const totals=async()=> (await db.query<{data:typeof expected}>('SELECT public.edupulse_delivery_participation() AS data')).rows[0].data.sort((a,b)=>a.publication_id.localeCompare(b.publication_id))
    for (const staff of [2,6]) {await as(staff);assert.deepEqual(await totals(),expected)}
    assert.equal((await db.query('SELECT * FROM public.edupulse_attempts')).rows.length,0)
    for (const role of [0,3,4]) {await as(role);await assert.rejects(totals,{code:'42501'})}
    const support=async(subject:number,role:string)=>(await db.query<{data:typeof expected}>("SELECT public.edupulse_support_action($1,'academic.read.page',$2) AS data",[ids[subject],JSON.stringify({role,resource:'delivery_participation'})])).rows[0].data.sort((a,b)=>a.publication_id.localeCompare(b.publication_id))
    assert.deepEqual(await support(6,'associate_dean'),expected)
    assert.deepEqual(await support(2,'dean'),expected)
    await assert.rejects(support(6,'dean'),{code:'42501'})
    await db.exec('RESET ROLE')
    await db.query("UPDATE auth.users SET banned_until=now()+interval '1 day' WHERE id=$1",[ids[6]])
    await as(4)
    await assert.rejects(support(6,'associate_dean'),{code:'42501'})
  } finally {await db.close()}
})
