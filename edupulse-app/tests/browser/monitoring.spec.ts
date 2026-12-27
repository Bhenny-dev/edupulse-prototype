import {test,expect,type Page} from '@playwright/test'
import {monitoringUI,monitoringStore} from '../monitoring-fixture'
import {scrollMaterial,scrollReadingStore} from '../monitoring-ui'

test.describe.configure({timeout:60000})

const open=async(page:Page)=>{await page.goto('/#/student-monitoring');await page.getByRole('button',{name:'Open IT 102 · BSIT-1A',exact:true}).click();return page.getByRole('dialog',{name:'IT 102 · BSIT-1A monitoring',exact:true})}
test('monitoring combines year/course/block discovery and scoped scores with a restored student breakdown',async({page})=>{
 await monitoringUI(page);await page.goto('/#/student-monitoring')
 await expect(page.getByRole('navigation').getByRole('link',{name:'Performance',exact:true})).toHaveCount(0)
 await expect(page.getByRole('region',{name:'Year 1',exact:true})).toBeVisible();await expect(page.getByRole('region',{name:'Year 2',exact:true})).toBeVisible()
 await page.getByRole('button',{name:'Open IT 102 · BSIT-1A',exact:true}).click();const dialog=page.getByRole('dialog',{name:'IT 102 · BSIT-1A monitoring',exact:true})
 await expect(dialog.getByRole('region',{name:'Enrolled students table',exact:true})).toContainText('Synthetic second learner');await expect(dialog).not.toContainText('Different block learner')
 await dialog.getByRole('button',{name:'Assessment Scores',exact:true}).click();await expect(dialog.getByRole('heading',{name:'Assessment score radar',exact:true})).toBeVisible()
 await expect(dialog.getByRole('region',{name:'Block assessment scores',exact:true})).not.toContainText('Not enrolled')
 await dialog.getByRole('button',{name:'Synthetic learner',exact:true}).click();const detail=page.getByRole('dialog',{name:'Student assessment breakdown',exact:true});await expect(detail).toContainText('Final average raw score: 67%')
 await page.reload();await expect(detail).toBeVisible();await expect(detail).toContainText('Arrays quiz');await detail.getByRole('button',{name:'Close student breakdown'}).click()
 await page.goto('/#/performance');await expect(page).toHaveURL(/student-monitoring/)
})
test('material charts and student popover use only this block and saved reading progress',async({page})=>{
 await monitoringUI(page);const dialog=await open(page);await dialog.getByRole('button',{name:'Learning Material Access',exact:true}).click()
 await expect.poll(()=>dialog.locator('.monitoring-modal-body').evaluate((element:any)=>element.scrollTop)).toBe(0)
 const row=dialog.getByRole('region',{name:'Block learning material progress',exact:true}).locator('tbody tr').first();await expect(row.locator('td').nth(2)).toContainText('1/3');await expect(row.getByRole('progressbar')).toHaveAttribute('value','50');await expect(row.getByRole('progressbar')).toHaveAttribute('max','100')
 for(const title of ['Learning material access radar','Material access history','Class access per material','Reading completion per material','Student reading progress'])await expect(dialog.getByRole('heading',{name:title,exact:true})).toBeVisible()
 await dialog.getByRole('button',{name:'Synthetic learner',exact:true}).click();const detail=page.getByRole('dialog',{name:'Student material progress',exact:true});await expect(detail).toContainText('Final reading average: 50%');await expect(detail.getByRole('progressbar')).toHaveCount(3)
 await page.reload();await expect(detail).toContainText('50%');await detail.getByRole('button',{name:'Close student breakdown'}).click();await expect(dialog).not.toContainText('Different block learner')
})
test('roster edits persist, failed saves stay visible, and removal requires prior suspension',async({page})=>{
 const {store}=await monitoringUI(page);const dialog=await open(page)
 await dialog.getByRole('button',{name:'Actions for Synthetic learner',exact:true}).click();await expect(page.getByRole('menuitem',{name:'Remove',exact:true})).toBeDisabled()
 await page.getByRole('menuitem',{name:'Edit',exact:true}).click();const edit=page.getByRole('dialog',{name:'Edit student membership',exact:true});await edit.getByLabel('Roster name',{exact:true}).fill('Edited learner');store.failSave=true;await edit.getByRole('button',{name:'Save roster changes',exact:true}).click();await expect(edit.getByRole('alert')).toContainText('not confirmed');await expect(edit.getByLabel('Roster name',{exact:true})).toHaveValue('Edited learner')
 await edit.getByRole('button',{name:'Save roster changes',exact:true}).click();await expect(edit).toHaveCount(0);await page.reload()
 await dialog.getByRole('button',{name:'Actions for Edited learner',exact:true}).click();await page.getByRole('menuitem',{name:'Suspend',exact:true}).click();const suspend=page.getByRole('dialog',{name:'Suspend student membership',exact:true});const writes=store.commands.filter(c=>c.operation==='workspace').length;await page.reload();await expect(suspend).toBeVisible();expect(store.commands.filter(c=>c.operation==='workspace')).toHaveLength(writes)
 await suspend.getByRole('button',{name:'Confirm suspension',exact:true}).click();await expect(suspend).toHaveCount(0);await dialog.getByRole('button',{name:'Actions for Edited learner',exact:true}).click();await expect(page.getByRole('menuitem',{name:'Remove',exact:true})).toBeEnabled();await page.getByRole('menuitem',{name:'Remove',exact:true}).click();await page.getByRole('button',{name:'Confirm removal',exact:true}).click();await expect(dialog.getByRole('region',{name:'Enrolled students table',exact:true})).not.toContainText('Edited learner')
 expect(store.records.attempts).toHaveLength(5)
})
test('a single-section material saves halfway and completion on exit, and reload replays no writes',async({page})=>{
 const store=scrollReadingStore()
 await monitoringUI(page,'student',store)
 await page.goto('/#/courseware')
 await page.getByRole('region',{name:'Your classes'}).getByRole('button',{name:/^Open IT 102 /}).click()
 await page.getByRole('region',{name:'Week 1',exact:true}).getByRole('button',{name:/^Open topic/}).first().click()
 const open=page.getByRole('button',{name:'Open material',exact:true}).first()
 const title=store.records.publications[0].title
 const dialog=page.getByRole('dialog',{name:title,exact:true})
 const progress=dialog.getByRole('progressbar',{name:'Reading progress',exact:true})
 const close=dialog.getByRole('button',{name:'Close material',exact:true})
 const materialProgress=page.getByRole('progressbar',{name:title+' reading progress',exact:true})
 await open.click()
 await expect(progress).toHaveAttribute('value','0')
 await expect(dialog.getByRole('button',{name:/confirm section/i})).toHaveCount(0)
 await scrollMaterial(page,0.5)
 await expect(progress).toHaveAttribute('value', /^(49|50|51)$/)
 const halfway=(await progress.getAttribute('value'))!
 await close.click()
 await expect(materialProgress).toHaveAttribute('value', halfway)
 expect(store.records.reading?.[0]?.completed_at).toBeNull()
 await open.click()
 await expect(progress).toHaveAttribute('value', halfway)
 const count=store.commands.length
 await page.reload()
 await expect(progress).toHaveAttribute('value', halfway)
 await scrollMaterial(page,0.2)
 await expect(progress).toHaveAttribute('value', halfway)
 expect(store.commands).toHaveLength(count)
 await scrollMaterial(page,1)
 await expect(progress).toHaveAttribute('value','100')
 await page.keyboard.press('Escape')
 await expect(materialProgress).toHaveAttribute('value','100')
 expect(store.records.reading?.[0]?.completed_at).toBeTruthy()
})

test('course modal fits desktop and narrow phones with keyboard exit and scoped reload',async({page})=>{
 await monitoringUI(page);const dialog=await open(page);await dialog.getByRole('button',{name:'Learning Material Access',exact:true}).click()
 for(const width of [320,768,1440]){await page.setViewportSize({width,height:900});await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);await expect(dialog).toBeVisible();expect(await dialog.locator('.monitoring-modal-body .card-header').evaluateAll(headers=>headers.every(header=>{const title=header.querySelector('h2'),button=header.querySelector('button');if(!title||!button)return true;const a=title.getBoundingClientRect(),b=button.getBoundingClientRect();return a.right<=b.left+1||a.bottom<=b.top+1||b.bottom<=a.top+1}))).toBe(true)}
 await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await expect(page.getByRole('button',{name:'Open IT 102 · BSIT-1A',exact:true})).toBeFocused()
})

test('course filters and new roster registration stay within the selected course/block',async({page})=>{
 await monitoringUI(page);await page.goto('/#/student-monitoring');await page.getByRole('combobox',{name:'Year level',exact:true}).selectOption('2');await expect(page.getByRole('button',{name:'Open IT 202 · BSIT-2A',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Open IT 102 · BSIT-1A',exact:true})).toHaveCount(0)
 await page.getByRole('combobox',{name:'Year level',exact:true}).selectOption('');await page.getByRole('searchbox',{name:'Search handled classes',exact:true}).fill('BSIT-1A');await expect(page.getByRole('button',{name:'Open IT 102 · BSIT-1B',exact:true})).toHaveCount(0)
 await page.getByRole('button',{name:'Open IT 102 · BSIT-1A',exact:true}).click();const dialog=page.getByRole('dialog',{name:'IT 102 · BSIT-1A monitoring',exact:true});await dialog.getByText('Add students to this block',{exact:true}).click();await dialog.getByRole('button',{name:'Choose students',exact:true}).click();await dialog.getByRole('checkbox',{name:'Select New enrolled learner',exact:true}).check();await expect(dialog.getByLabel('Course for selected students',{exact:true})).toBeDisabled();await expect(dialog.getByRole('textbox',{name:'Block section',exact:true})).not.toBeEditable();await dialog.getByRole('button',{name:'Register selected students (1)',exact:true}).click();await expect(dialog.getByRole('region',{name:'Enrolled students table',exact:true})).toContainText('New enrolled learner');await page.reload();await expect(dialog.getByRole('region',{name:'Enrolled students table',exact:true})).toContainText('New enrolled learner')
})


test('dashboard cards filter memberships; action menus restore without a write and Escape keeps the class open',async({page})=>{
 const {store}=await monitoringUI(page);const dialog=await open(page)
 await expect(dialog.locator('.monitoring-summary .glass-icon')).toHaveCount(4)
 await dialog.getByRole('button',{name:'Suspended students',exact:true}).click();await expect(dialog).toContainText('No enrolled students match your search.')
 await dialog.getByRole('button',{name:'Active students',exact:true}).click();await expect(dialog.getByRole('combobox',{name:'Membership status'})).toHaveValue('active')
 const trigger=dialog.getByRole('button',{name:'Actions for Synthetic learner',exact:true});await trigger.focus();await page.keyboard.press('ArrowDown')
 const menu=page.getByRole('menu',{name:'Actions for Synthetic learner',exact:true});await expect(menu).toBeVisible();await page.keyboard.press('Escape');await expect(menu).toHaveCount(0);await expect(dialog).toBeVisible();await expect(trigger).toBeFocused()
 await trigger.click();const writes=store.commands.length;await page.reload();await expect(menu).toBeVisible();await expect(menu.getByRole('menuitem').first()).toBeFocused();expect(store.commands).toHaveLength(writes)
 await page.keyboard.press('Tab');await expect(menu).toHaveCount(0);await expect(dialog).toBeVisible()
 const scoresTab=dialog.getByRole('button',{name:'Assessment Scores',exact:true})
 await scoresTab.click();await expect(scoresTab).toHaveAttribute('aria-pressed','true')
 await expect(dialog.locator('.monitoring-summary .glass-icon')).toHaveCount(4)
 await dialog.getByRole('button',{name:'Students in this block',exact:true}).click();await expect(dialog.getByRole('heading',{name:'Assessment scores by student',exact:true})).toBeInViewport()
})

test('inactive and unreleased courses explain missing data and never manufacture student activity',async({page})=>{
 const store=monitoringStore();store.records.courses[0].active=false;store.records.courses[0].syllabus_status='checked';store.records.publications=[];store.records.attempts=[];store.records.accesses=[];store.records.reading=[];await monitoringUI(page,'instructor',store)
 const dialog=await open(page);await dialog.getByRole('button',{name:'Assessment Scores',exact:true}).click();await expect(dialog.getByRole('region',{name:'Course delivery status'})).toContainText('checked syllabus')
 await dialog.getByRole('button',{name:'Course delivery actions',exact:true}).click();await expect(page.getByRole('menuitem',{name:'Review syllabus',exact:true})).toBeVisible();await page.keyboard.press('Escape')
 await dialog.getByRole('button',{name:'Learning Material Access',exact:true}).click();await expect(dialog.getByRole('region',{name:'Course delivery status'})).toContainText('Course delivery is not active')
 expect(store.commands).toHaveLength(0)
})
test('item analysis lists every question of the chosen assessment with percent correct from marked answers',async({page})=>{
 const store=monitoringStore();await monitoringUI(page,'instructor',store);const dialog=await open(page)
 await dialog.getByRole('button',{name:'Assessment Scores',exact:true}).click()
 const picker=dialog.getByRole('combobox',{name:'Item analysis assessment',exact:true});await expect(picker).toBeVisible()
 const chosenId=await picker.inputValue(),chosen=store.records.publications.find((p:any)=>p.id===chosenId)!
 const table=dialog.getByRole('region',{name:`Item analysis for ${chosen.title}`,exact:true})
 const rows=table.getByRole('row').filter({hasText:/^Q\d/})
 await expect(rows).toHaveCount((chosen.content as any).questions.length)
 for(let i=0;i<await rows.count();i++){
  const cells=(await rows.nth(i).getByRole('cell').allInnerTexts()).map(t=>t.trim())
  const marked=Number(cells[3]),correct=Number(cells[4])
  expect(correct).toBeLessThanOrEqual(marked)
  expect(cells[5]).toContain(marked?`${Math.round(correct/marked*100)}%`:'No marked answers')
 }
 await expect(dialog).not.toContainText('correctIndex')
})
test('the Dean reads item analysis on Performance without any write',async({page})=>{
 const store=monitoringStore();await monitoringUI(page,'dean',store)
 const writes:string[]=[];page.on('request',r=>{if(r.method()!=='GET'&&/\/api\/ai\?action=(academic|workspace)/.test(r.url())&&!/"operation":"(read|list)"/.test(r.postData()||''))writes.push(r.url())})
 await page.goto('/#/performance');await page.getByRole('button',{name:'Assessment Scores',exact:true}).click()
 const picker=page.getByRole('combobox',{name:'Item analysis assessment',exact:true});await expect(picker).toBeVisible()
 const chosenId=await picker.inputValue(),chosen=store.records.publications.find((p:any)=>p.id===chosenId)!
 await expect(page.getByRole('region',{name:`Item analysis for ${chosen.title}`,exact:true}).getByRole('row').filter({hasText:/^Q\d/})).toHaveCount((chosen.content as any).questions.length)
 expect(writes).toEqual([])
})
test('students never see class-wide item analysis on their Performance page',async({page})=>{
 await monitoringUI(page,'student');await page.goto('/#/performance')
 await page.getByRole('button',{name:'Assessment Scores',exact:true}).click()
 await expect(page.getByRole('heading',{level:1}).first()).toBeVisible();await expect(page.getByRole('button',{name:'Assessment Scores',exact:true})).toBeVisible()
 await expect(page.getByRole('combobox',{name:'Item analysis assessment',exact:true})).toHaveCount(0)
 await expect(page.getByText('Item analysis',{exact:true})).toHaveCount(0)
})
