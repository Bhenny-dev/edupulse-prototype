import {test,expect} from './fixtures'
import {mkdir} from 'node:fs/promises'
import {automaticRecordsUI} from '../automatic-records-fixture'
import {instructorCourseUI} from '../instructor-course-fixture'
const root='../feature-documentation/system-manual/27-cached-workspaces'
async function shot(page:any,name:string){await mkdir(root,{recursive:true});await page.mouse.move(2,400);await page.screenshot({path:`${root}/${name}.png`,animations:'disabled',fullPage:true,style:'.app-topbar{position:static !important}'})}
async function openInstructorLesson(page:any,_fixture:any){
 await page.goto('/#/dashboard')
 await page.getByRole('button',{name:'Open course IT 102 - BSIT-1A',exact:true}).click()
 const week=page.getByRole('region',{name:'Week 1',exact:true}),topic=week.getByRole('region',{name:'Variables and named values',exact:true})
 await topic.getByRole('button',{name:/^Open topic Variables and named values/}).click()
 const topicReader=page.getByRole('dialog',{name:'Variables and named values',exact:true})
 await topicReader.getByRole('button',{name:'Open Variables lesson',exact:true}).click()
 const reader=page.getByRole('dialog',{name:'Variables lesson',exact:true})
 await expect(reader).toContainText('A variable stores a value.')
 return reader
}
test('workspace cache: retained course presentation and manual account refresh',async({page})=>{
 const fixture=await instructorCourseUI(page);fixture.records.courses[0].outline=fixture.syllabus.courseOutline
 let reader=await openInstructorLesson(page,fixture)
 await reader.getByRole('button',{name:'Presentation',exact:true}).click();await reader.getByRole('button',{name:'Next slide',exact:true}).click()
 await page.goBack();await expect(page.getByRole('heading',{name:'Home',exact:true})).toBeVisible()
 await page.getByRole('button',{name:'Open course IT 102 - BSIT-1A',exact:true}).click();await expect(page.locator('.pres-topbar-counter')).toHaveText('2 / 2');await shot(page,'01-retained-reader')
 await page.goto('/#/settings?tab=privacy');await expect(page.getByRole('button',{name:'Refresh workspace and records',exact:true})).toBeEnabled();await shot(page,'02-manual-refresh');await page.screenshot({path:'../feature-documentation/system-walkthrough/02-shared-interface/14-settings-data-and-privacy.png',animations:'disabled',fullPage:true,style:'.app-topbar{position:static !important}'})
})
test('workspace cache: another tab announces updates without applying them',async({page})=>{
 const fixture=await automaticRecordsUI(page);await page.goto('/#/dashboard');await expect(page.locator('.academic-sync-status')).toHaveAttribute('data-records-state','ready');await page.waitForLoadState('networkidle')
 const before=fixture.counts().gets;await page.evaluate(()=>{const c=new BroadcastChannel('edupulse-records-fe67b9d2-719b-4b10-91cd-76031ab115fe');c.postMessage('invalidate');c.close()});await expect(page.getByText('Updates available',{exact:true})).toBeVisible();expect(fixture.counts().gets).toBe(before);await shot(page,'03-updates-available')
 const release=fixture.holdRead();try{await page.getByRole('button',{name:'Refresh records',exact:true}).click();await expect.poll(()=>fixture.counts().gets).toBeGreaterThan(before);await shot(page,'04-manual-read-pending')}finally{release()}
})

test('workspace cache: browser reload restores the open presentation and slide',async({page})=>{
 const fixture=await instructorCourseUI(page);fixture.records.courses[0].outline=fixture.syllabus.courseOutline
 const reader=await openInstructorLesson(page,fixture)
 await reader.getByRole('button',{name:'Presentation',exact:true}).click();await reader.getByRole('button',{name:'Next slide',exact:true}).click()
 await expect(page.locator('.pres-topbar-counter')).toHaveText('2 / 2');await page.reload();await expect(page.locator('.pres-topbar-counter')).toHaveText('2 / 2');await shot(page,'05-reloaded-reader')
})
