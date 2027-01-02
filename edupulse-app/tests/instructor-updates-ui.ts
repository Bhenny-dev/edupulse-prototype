import {expect,type Locator,type Page} from '@playwright/test'
import {instructorUpdatesUI,sender,recipient,sharedStore} from './instructor-updates-fixture'
type Capture=(name:string,target?:any)=>Promise<void>
async function clickAfterPulseClears(page:Page,control:Locator){
 // The dock stays in its corner, so the person scrolls the control clear of it.
 await control.evaluate(element=>element.scrollIntoView({block:'center'}))
 const dock=page.locator('.connected-pulse-dock')
 await expect.poll(async()=>{
  const [targetBox,dockBox]=await Promise.all([control.boundingBox(),dock.boundingBox()])
  return !targetBox||!dockBox||targetBox.x+targetBox.width<=dockBox.x||targetBox.x>=dockBox.x+dockBox.width||targetBox.y+targetBox.height<=dockBox.y||targetBox.y>=dockBox.y+dockBox.height
 }).toBe(true)
 await control.click()
}
export async function instructorDashboardScene(page:Page,capture?:Capture){
 await instructorUpdatesUI(page)
 // Home lists the classes; blocks and scores live in each class and on Student Monitoring.
 await page.goto('/#/dashboard')
 const main=page.getByRole('main')
 await expect(main.getByRole('heading',{name:'Home',exact:true})).toBeVisible()
 for(const heading of ['My Block Sections','Score Snapshot','My courses and block sections'])await expect(main.getByRole('heading',{name:heading,exact:true})).toHaveCount(0)
 await expect(main.locator('.kpi-card')).toHaveCount(0)
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
 await capture?.('dashboard',main)
}
export async function instructorSyllabusScene(page:Page,capture?:Capture){
 const {store}=await instructorUpdatesUI(page)
 await page.goto('/#/syllabus?tab=mine')
 const table=page.locator('.syllabus-list')
 await expect(table.getByRole('columnheader',{name:'Version',exact:true})).toHaveCount(0);await expect(table.getByRole('columnheader',{name:'Outline',exact:true})).toHaveCount(0)
 await expect(table.getByTitle('Archive',{exact:true})).toHaveCount(0);await expect(table.getByTitle('Review recorded changes',{exact:true})).toHaveCount(0)
 await expect(table.getByTitle('Version History',{exact:true})).toHaveCount(0)
 await expect(table.getByTitle('Copy for next term',{exact:true})).toHaveCount(0)
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
 await capture?.('my-syllabus',table)
 await expect(table.getByTitle('Delete syllabus',{exact:true})).toHaveCount(0)
 const suspend=table.getByTitle('Suspend syllabus',{exact:true});await clickAfterPulseClears(page,suspend);await page.reload();const suspension=page.getByRole('dialog',{name:'Suspend syllabus',exact:true});await expect(suspension).toBeVisible();await capture?.('suspend-syllabus',suspension)
 await suspension.getByRole('button',{name:'Confirm suspension',exact:true}).click();await expect(table).toContainText('Suspended');expect(store.workspaces[sender].syllabi[0].suspended).toBe(true)
 await expect(table.getByRole('button',{name:'Resume syllabus',exact:true})).toBeVisible()
 const remove=table.getByTitle('Delete syllabus',{exact:true});await clickAfterPulseClears(page,remove);await page.reload();const dialog=page.getByRole('dialog',{name:'Delete syllabus',exact:true});await expect(dialog).toBeVisible();await capture?.('delete-syllabus',dialog)
 await dialog.getByRole('button',{name:'Cancel',exact:true}).click();expect(store.workspaces[sender].syllabi).toHaveLength(1)
 const retry=table.getByTitle('Delete syllabus',{exact:true});await clickAfterPulseClears(page,retry);store.failDelete=true
 await dialog.getByRole('button',{name:'Confirm delete',exact:true}).click();await expect(dialog.getByRole('alert')).toContainText('Synthetic unavailable save');expect(store.workspaces[sender].syllabi).toHaveLength(1)
 await dialog.getByRole('button',{name:'Confirm delete',exact:true}).click();await expect(table).toHaveCount(0);expect(store.workspaces[sender].syllabi).toHaveLength(0);expect(store.workspaces[sender].content).toEqual({})
 await page.reload();await expect(table).toHaveCount(0)
}
export async function instructorSharingScene(page:Page,capture?:Capture){
 const store=sharedStore();await instructorUpdatesUI(page,sender,store)
 await page.goto('/#/syllabus?tab=mine');await page.locator('.syllabus-list').getByTitle('Share syllabus',{exact:true}).click()
 await page.reload();const dialog=page.getByRole('dialog',{name:'Share syllabus',exact:true});await expect(dialog).toBeVisible();await expect(dialog.getByLabel('Instructor',{exact:true})).toHaveValue('')
 await dialog.getByLabel('Instructor',{exact:true}).selectOption(recipient);expect(await dialog.evaluate(element=>element.scrollWidth<=element.clientWidth+1)).toBe(true);await capture?.('share-syllabus',dialog)
 await dialog.getByRole('button',{name:'Share syllabus',exact:true}).click();await expect(dialog).toHaveCount(0)
 await page.getByRole('button',{name:'Shared Repository',exact:true}).click();await expect(page.getByRole('heading',{name:'My shared syllabi'})).toBeVisible();await expect(page.getByText('Synthetic recipient',{exact:true})).toBeVisible();for(const toast of await page.locator('.toast').all())await toast.click();await capture?.('shared-repository',page.locator('section').filter({has:page.getByRole('heading',{name:'My shared syllabi',exact:true})}))
 const problems:string[]=[]
 const browser=page.context().browser()!,context=await browser.newContext({viewport:page.viewportSize()!,isMobile:page.viewportSize()!.width<600,hasTouch:page.viewportSize()!.width<600})
 try{
  const received=await context.newPage();received.on('pageerror',error=>problems.push(error.message));await received.emulateMedia({reducedMotion:'reduce'});await instructorUpdatesUI(received,recipient,store);await received.goto(new URL('/#/syllabus?tab=mine',page.url()).href)
  await expect(received.getByText('Shared by Synthetic sender',{exact:true})).toBeVisible()
  await capture?.('received-syllabus',received.locator('.card').filter({has:received.getByRole('heading',{name:'Shared with me',exact:true})}))
  await received.getByRole('button',{name:'View shared syllabus',exact:true}).click();await expect(received.locator('.syllabus-view-modal')).toBeVisible();await received.reload();await expect(received.locator('.syllabus-view-modal')).toBeVisible();await received.locator('.syllabus-view-modal').getByRole('button',{name:'Close syllabus details',exact:true}).click()
  await received.getByRole('button',{name:'Use as draft',exact:true}).click();await expect(received.locator('.syllabus-list')).toContainText('Shared by Synthetic sender');expect(store.workspaces[recipient].syllabi[0].status).toBe('drafted');expect(store.workspaces[recipient].syllabi[0].approvedFile).toBeUndefined()
  await received.reload();await expect(received.locator('.syllabus-list')).toContainText('Shared by Synthetic sender')
  await received.getByRole('button',{name:'Use approved copy',exact:true}).click();await received.reload()
  const approved=received.getByRole('dialog',{name:'Acknowledge approved syllabus',exact:true});await expect(received.getByRole('main')).toBeVisible({timeout:15000});await expect(approved).toBeVisible({timeout:15000});await expect(approved.getByRole('checkbox')).not.toBeChecked();await approved.getByRole('checkbox').check();await capture?.('acknowledge-approved',approved)
  await approved.getByRole('button',{name:'Acknowledge and open course',exact:true}).click();await expect(received).toHaveURL(/course=approved-received-copy/)
  expect(store.workspaces[recipient].syllabi.find((row:any)=>row.id==='approved-received-copy').status).toBe('active')
  await received.goto(new URL('/#/syllabus?tab=mine',page.url()).href)

  await received.getByRole('button',{name:'Shared Repository',exact:true}).click();await expect(received.getByText('You have not shared any syllabi yet.',{exact:false})).toBeVisible()
 }finally{await context.close();expect(problems).toEqual([])}
 expect(store.workspaces[sender].syllabi).toHaveLength(1)
}
