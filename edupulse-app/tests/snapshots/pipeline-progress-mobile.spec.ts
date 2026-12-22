import {test,expect} from './fixtures'
import {pipelineProgressUI} from '../pipeline-progress-fixture'
import {mkdir} from 'node:fs/promises'
const dir='../feature-documentation/system-manual/33-pipeline-progress'
for(const role of ['student','instructor'])test(`pipeline progress mobile: ${role}`,async({page})=>{
 const fixture=await pipelineProgressUI(page,role)
 if(role==='student'){
  const publication=fixture.records.publications.find((item:any)=>item.id===fixture.records.attempts[0].publication_id)!
  await page.goto(`/#/courseware?course=${publication.course_id}&item=${publication.id}`)
  const score=page.getByRole('status').filter({hasText:'Saved score: 1/3'})
  await expect(score).toBeVisible();await score.scrollIntoViewIfNeeded()
 }else{
  await page.goto('/#/student-monitoring?course='+'a'.repeat(32)+'&block=BSIT-1A&tab=assessments')
  await expect(page.getByRole('heading',{name:'Assessment scores by student',exact:true})).toBeVisible()
 }
 await expect(page.getByText(/Pipeline test|labelled pipeline/i)).toHaveCount(0);await mkdir(dir,{recursive:true})
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
 await page.screenshot({path:`${dir}/05-mobile-${role}.png`,fullPage:role!=='student',scale:'css',animations:'disabled'})
})
