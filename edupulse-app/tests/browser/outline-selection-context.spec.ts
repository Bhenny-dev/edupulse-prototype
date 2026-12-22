import {test,expect} from '@playwright/test'
import {retainedSourcesUI,sourceRefs,sourceLesson} from '../retained-sources-fixture'

test('source basis stays bound to the inspected quote when another passage is selected',async({page})=>{
 const fixture=await retainedSourcesUI(page)
 const networkTopic={id:'network-components',ilos:'Identify network components and explain their roles.',contents:['Network components'],activities:'Guided discussion',assessments:'Explain the device roles.',assessmentTypes:['Multiple choice'],resources:[{name:sourceRefs[0]!.title,url:sourceRefs[0]!.url}]}
 const syllabus={...fixture.syllabus,courseOutline:[{week:1,sections:[networkTopic]}]}
 fixture.setWorkspace({...fixture.getWorkspace(),syllabi:[syllabus],content:{}})
 await page.goto(`/#/courseware?course=${fixture.syllabus.id}&tab=materials`)
 const panel=page.locator('.syllabus-sources')
 if(!await panel.evaluate(element=>(element as HTMLDetailsElement).open))await panel.locator('summary').click()
 await panel.getByRole('button',{name:'Search and read sources',exact:true}).click()
 await expect(panel).toContainText('Retained')
 const snapshot=fixture.snapshots.find(row=>row.reference.url===sourceRefs[0]!.url)!
 expect(snapshot).toBeTruthy()
 const itemId='network-components-generated-draft'
 const item={syllabusId:syllabus.id,week:1,type:'material',status:'draft',position:3072,content:{title:'Network components and classroom connections',courseTopicId:networkTopic.id,courseItemId:itemId,sections:[{heading:'Network component roles',body:sourceLesson}],ai:{sources:[{citation:1,title:sourceRefs[0]!.title,text:snapshot.text,retained:{id:snapshot.id,sha256:snapshot.sha256,reference:sourceRefs[0]}}]}}}
 fixture.setWorkspace({...fixture.getWorkspace(),content:{[itemId]:item}})
 await page.reload()
 await page.goto(`/#/courseware?course=${fixture.syllabus.id}&tab=materials&item=${itemId}`)
 const reader=page.getByRole('dialog',{name:'Network components and classroom connections',exact:true})
 await expect(reader).toBeVisible({timeout:30000})
 const select=async(start:number,end:number)=>{
  const selected=await page.locator('.doc-viewer-text').first().evaluate((element,{start,end})=>{const walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT),node=walker.nextNode()!,range=document.createRange();range.setStart(node,start);range.setEnd(node,Math.min(end,node.textContent!.length));window.getSelection()!.removeAllRanges();window.getSelection()!.addRange(range);return range.toString()},{start,end})
  await page.locator('.doc-viewer-text').first().dispatchEvent('mouseup');return selected
 }
 const first=await select(0,100);await page.getByRole('button',{name:'Find source for selection',exact:true}).click()
 const popup=page.getByRole('dialog',{name:'Source basis for selected passage',exact:true});await expect(popup.locator('mark')).toBeVisible();await expect(popup.locator('blockquote')).toHaveText(first)
 const second=await select(8,40);expect(second).not.toBe(first);await expect(popup.locator('blockquote')).toHaveText(first)
 const update=popup.getByRole('button',{name:'Update source basis',exact:true});await expect(update).toBeEnabled();await update.click();await expect(popup.locator('blockquote')).toHaveText(second);await expect(popup.locator('mark')).toBeVisible()
 await page.route('**/api/ai?action=chat',async route=>{expect(route.request().postDataJSON().message.endsWith(second)).toBe(true);await route.fulfill({json:{mode:'generated',answer:'Synthetic checked selection context.',sources:[]}})})
 await popup.getByRole('button',{name:'Explain in Pulse',exact:true}).first().click();await expect(page.getByRole('dialog',{name:'Pulse',exact:true})).toContainText('Synthetic checked selection context.')
})
