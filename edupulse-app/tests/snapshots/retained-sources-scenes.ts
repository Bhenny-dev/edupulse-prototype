import {expect,type Page} from '@playwright/test'
import {mkdir} from 'node:fs/promises'
import {retainedSourcesUI,sourceRefs,sourceLesson,attachFormattedSource,formattedSourceText,openRetainedSources} from '../retained-sources-fixture'
import {makePdf} from '../fixtures'
const root='../feature-documentation/system-manual/31-retained-syllabus-sources'
async function shot(page:Page,name:string){if(process.env.SNAPSHOT_SCENES&&!new RegExp(process.env.SNAPSHOT_SCENES).test('31-retained-syllabus-sources/'+name))return;await mkdir(root,{recursive:true});for(let i=0;i<20&&await page.locator('.toast').count();i++)await page.locator('.toast').first().click({timeout:1000}).catch(()=>{});await expect(page.locator('.toast')).toHaveCount(0);await page.mouse.move(2,400);await page.evaluate(async()=>{await Promise.race([document.fonts.ready,new Promise(resolve=>setTimeout(resolve,5000))])});await page.screenshot({path:`${root}/${name}.png`,animations:'disabled',timeout:30000,style:'.app-topbar{position:static !important}'})}
export async function sourceScene(page:Page,mobile=false,dark=false){
 if(dark)await page.addInitScript(()=>localStorage.setItem('edupulse-dark-mode','true'))
 const fixture=await retainedSourcesUI(page),{panel}=await openRetainedSources(page,fixture.syllabus.id);await expect(panel).toContainText('Book metadata only');await panel.locator('> summary').scrollIntoViewIfNeeded()
 const prefix=mobile?'mobile-':dark?'dark-':''
 await shot(page,`${prefix}01-syllabus-sources`)
 const release=fixture.holdRead();try{await panel.getByRole('button',{name:'Search and read sources',exact:true}).click();await expect(panel.getByRole('status')).toContainText('Reading 3 references (0 of 3)');if(!mobile&&!dark)await shot(page,'02-reading-sources')}finally{release()}
 await expect(panel).toContainText('1 retained');await expect(panel).toContainText('Source search or reading unavailable');if(mobile)await panel.locator('li').nth(2).scrollIntoViewIfNeeded();await shot(page,`${prefix}03-retained-and-unread`)
 if(mobile||dark)return
 const guide=panel.locator('li').filter({has:page.getByText(sourceRefs[0]!.title,{exact:true})})
 await guide.getByRole('button',{name:'View',exact:true}).click();const review=page.getByRole('dialog',{name:'Retained source review'});await expect(review).toHaveClass(/page-modal-fullscreen/);await expect(review.getByTestId('retained-source-body')).toContainText('Network components include hosts');await expect(review.getByRole('button',{name:'Download PDF',exact:true})).toBeInViewport();await shot(page,'06-retained-source-review');await page.keyboard.press('Escape');await expect(review).toHaveCount(0);await expect(guide.getByRole('button',{name:'View',exact:true})).toBeFocused()
 await panel.getByRole('button',{name:`Source actions for ${sourceRefs[1]!.title}`,exact:true}).click();await shot(page,'07-book-source-actions');await page.getByRole('menuitem',{name:'Attach readable copy',exact:true}).click()
 const pdf=Buffer.from(makePdf([['Sample Networks Book',...sourceLesson.match(/.{1,88}(?:\s|$)/g)||[sourceLesson]],['Chapter 2: Classroom diagrams','Review the host, switch, router and link labels before revising a network diagram.']]))
 await panel.getByLabel('Attach readable reference copy',{exact:true}).setInputFiles({name:'sample-book.pdf',mimeType:'application/pdf',buffer:pdf});await expect(panel).toContainText('2 retained');await panel.locator('li').filter({has:page.getByText(sourceRefs[1]!.title,{exact:true})}).getByRole('button',{name:'View',exact:true}).click();const bookReview=page.getByRole('dialog',{name:'Retained source review'});await expect(bookReview).toHaveClass(/page-modal-fullscreen/);await expect(bookReview).toContainText('2 pages');await shot(page,'08-retained-book-copy');await page.keyboard.press('Escape')
 fixture.advanceEdition();await panel.getByRole('button',{name:`Source actions for ${sourceRefs[0]!.title}`,exact:true}).click();await page.getByRole('menuitem',{name:'Search or read again',exact:true}).click();await expect(panel).toContainText('2 saved versions');await shot(page,'09-source-versions')
 await panel.getByRole('button',{name:`Source actions for ${sourceRefs[0]!.title}`,exact:true}).click();await shot(page,'10-retained-source-actions');await page.getByRole('menuitem',{name:'Remove retained version',exact:true}).click();await expect(page.getByRole('dialog',{name:'Remove retained source version'})).toBeVisible();await shot(page,'11-remove-confirmation');await page.getByRole('button',{name:'Cancel',exact:true}).click()
}

/** T28.14: a syllabus without references, then the one the instructor adds. */
export async function addReferenceScene(page:Page,mobile=false){
 const fixture=await retainedSourcesUI(page);fixture.setWorkspace({...fixture.getWorkspace() as any,syllabi:[{...fixture.syllabus,books:[],onlineReferences:[]}]})
 const {panel}=await openRetainedSources(page,fixture.syllabus.id),add=panel.locator('.syllabus-add-reference');await expect(add).toContainText('This syllabus lists no references.')
 await panel.scrollIntoViewIfNeeded();if(!mobile)await shot(page,'16-add-a-reference')
 await add.getByLabel('Reference file',{exact:true}).setInputFiles({name:'network-study-guide.md',mimeType:'text/markdown',buffer:Buffer.from(formattedSourceText)})
 const row=panel.locator('.syllabus-source-list > li').filter({hasText:'network-study-guide'});await expect(row).toContainText('Added by you, not in the approved syllabus file');await expect(row).toContainText('Retained')
 await row.scrollIntoViewIfNeeded();await shot(page,`${mobile?'mobile-':''}17-added-reference`)
}

export async function formattedSourceScene(page:Page,mobile=false,dark=false){
 if(dark)await page.addInitScript(()=>localStorage.setItem('edupulse-dark-mode','true'))
 const fixture=await retainedSourcesUI(page,false);await openRetainedSources(page,fixture.syllabus.id)
 const row=await attachFormattedSource(page);await expect(row.getByRole('button',{name:'View',exact:true})).toBeVisible();await row.getByRole('button',{name:'View',exact:true}).click()
 const dialog=page.getByRole('dialog',{name:'Retained source review',exact:true});await expect(dialog).toHaveClass(/page-modal-fullscreen/);await expect(dialog.getByRole('heading',{name:'Guided explanation',exact:true})).toBeVisible()
 await expect(dialog.getByRole('table')).toHaveCount(1);await expect(dialog.getByRole('button',{name:'Download PDF',exact:true})).toBeVisible()
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
 await shot(page,`${mobile?'mobile-':dark?'dark-':''}12-formatted-source-review`)
 if(!dark){await dialog.getByRole('heading',{name:'Compare the devices',exact:true}).evaluate(node=>node.scrollIntoView({block:'start'}));await expect(dialog.getByRole('table')).toBeInViewport({ratio:.99});await shot(page,`${mobile?'mobile-':''}13-source-table-and-list`)}
}
