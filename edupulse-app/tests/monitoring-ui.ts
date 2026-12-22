import {expect,type Page,type Locator} from '@playwright/test'
import {monitoringUI,monitoringStore} from './monitoring-fixture'
export type MonitoringShot=(name:string,target?:Page|Locator)=>Promise<void>
const noop:MonitoringShot=async()=>{}
export async function monitoringScenes(page:Page,shot:MonitoringShot=noop){
 await monitoringUI(page);await page.goto('/#/student-monitoring')
 await expect(page.getByRole('region',{name:'Year 2',exact:true})).toBeVisible();await shot('01-handled-classes')
 await page.getByRole('button',{name:'Open IT 102 · BSIT-1A',exact:true}).click()
 const dialog=page.getByRole('dialog',{name:'IT 102 · BSIT-1A monitoring',exact:true})
 await expect(dialog.getByRole('region',{name:'Enrolled students table',exact:true})).not.toContainText('Different block learner');await shot('02-class-students',dialog)
 await dialog.getByRole('button',{name:'Actions for Synthetic learner',exact:true}).click();await page.getByRole('menuitem',{name:'Edit',exact:true}).click();await shot('08-edit-membership',page.getByRole('dialog',{name:'Edit student membership',exact:true}));await page.keyboard.press('Escape')
 await dialog.getByRole('button',{name:'Actions for Synthetic learner',exact:true}).click();await shot('14-roster-actions',page.getByRole('menu',{name:'Actions for Synthetic learner',exact:true}));await page.getByRole('menuitem',{name:'Suspend',exact:true}).click();await shot('09-suspend-membership',page.getByRole('dialog',{name:'Suspend student membership',exact:true}));await page.keyboard.press('Escape')
 await dialog.getByRole('button',{name:'Assessment Scores',exact:true}).click();await expect(dialog.getByRole('img',{name:/^Assessment score radar:/})).toBeVisible();await shot('03-assessment-overview',dialog)
 const panel=(title:string)=>dialog.locator('section.card').filter({has:page.getByRole('heading',{name:title,exact:true})})
 await shot('04-assessment-students',panel('Assessment scores by student'))
 await dialog.getByRole('button',{name:'Synthetic learner',exact:true}).click();const assessment=page.getByRole('dialog',{name:'Student assessment breakdown',exact:true});await expect(assessment).toContainText('67%');await shot('05-assessment-breakdown',assessment);await page.keyboard.press('Escape')
 await dialog.getByRole('button',{name:'Learning Material Access',exact:true}).click();await expect(dialog.getByRole('heading',{name:'Learning material access radar',exact:true})).toBeVisible();await shot('06-material-overview',dialog)
 await shot('10-material-completion',panel('Reading completion per material'));await shot('11-material-students',panel('Learning material access by student'))
 await dialog.getByRole('button',{name:'Synthetic learner',exact:true}).click();const material=page.getByRole('dialog',{name:'Student material progress',exact:true});await expect(material).toContainText('50%');await shot('07-material-breakdown',material)
}
export function scrollReadingStore(){
 const store=monitoringStore()
 store.records.reading=[]
 const material=store.records.publications[0]
 material.content={...material.content,sections: [{ heading: 'Tracing a variable', body: Array.from({length:32},(_,index)=>`Start with the value ${index + 1}. Trace the assignment from right to left. Write the new value and test your result against the next example.`).join('\n\n') }] }
 return store
}
export async function scrollMaterial(page:Page,fraction:number){
 await page.locator('.material-scroll-reader [data-reading-content]').evaluate(async (document,fraction)=>{
  await document.ownerDocument.fonts.ready
  const body=document.closest('.reader-page-body')!
  const rect=document.getBoundingClientRect(), viewport=body.getBoundingClientRect()
  const scale=viewport.height/(body as HTMLElement).offsetHeight
  const start=(rect.top-viewport.top)/scale+body.scrollTop
  const end=(rect.bottom-viewport.top)/scale+body.scrollTop-body.clientHeight
  body.scrollTop=fraction===0?0:Math.ceil(start+(end-start)*fraction)
 },fraction)
}
export async function monitoringReadingScene(page:Page,shot:MonitoringShot=noop){
 const store=scrollReadingStore()
 await monitoringUI(page,'student',store)
 await page.goto('/#/courseware')
 await page.getByRole('region',{name:'Your classes'}).getByRole('button',{name:/^Open IT 102 /}).click()
 const stream=page.getByRole('navigation',{name:'Student course sections'}).getByRole('button',{name:'Stream',exact:true})
 await expect(stream).toBeVisible()
 await page.getByRole('button',{name:'Open topic Variables, Week 1',exact:true}).click()
 const topic=page.getByRole('dialog',{name:'Variables',exact:true})
 await topic.getByRole('button',{name:'Open material',exact:true}).click()
 await scrollMaterial(page,0.5)
 const reader=page.getByRole('dialog',{name:store.records.publications[0].title,exact:true})
 await expect(reader.getByRole('progressbar',{name:'Reading progress',exact:true})).toHaveAttribute('value','50')
 await expect.poll(()=>store.records.reading?.[0]?.scroll_percent).toBe(50)
 await scrollMaterial(page,0)
 await shot('12-student-reading',reader)
}

export async function monitoringAvailabilityScenes(page:Page,shot:MonitoringShot=noop){
 const store=monitoringStore();store.records.courses[0].active=false;store.records.courses[0].syllabus_status='checked'
 store.records.publications=[];store.records.attempts=[];store.records.accesses=[];store.records.reading=[]
 await monitoringUI(page,'instructor',store);await page.goto('/#/student-monitoring');await page.getByRole('button',{name:'Open IT 102 \u00b7 BSIT-1A',exact:true}).click()
 const dialog=page.getByRole('dialog',{name:'IT 102 \u00b7 BSIT-1A monitoring',exact:true});await dialog.getByRole('button',{name:'Assessment Scores',exact:true}).click()
 await expect(dialog.getByRole('region',{name:'Course delivery status'})).toContainText('checked syllabus');await shot('15-delivery-status',dialog)
}
