import {test,expect} from '@playwright/test'
import {readFile} from 'node:fs/promises'
import {retainedSourcesUI,sourceRefs,attachFormattedSource,formattedSourceText,openRetainedSources} from '../retained-sources-fixture'
import {makePdf} from '../fixtures'
import {extractText} from 'unpdf'

test.setTimeout(90000)

test('linked sources remain separate from unread book metadata and open in the full-page reader',async({page})=>{
 const fixture=await retainedSourcesUI(page),{panel}=await openRetainedSources(page,fixture.syllabus.id)
 await expect(panel).toContainText('Book metadata only')
 await panel.getByRole('button',{name:'Search and read sources',exact:true}).click()
 await expect(panel).toContainText('1 retained');await expect(panel).toContainText('Source search or reading unavailable')
 expect(fixture.reads).toContain(sourceRefs[0]!.title);expect(fixture.snapshots).toHaveLength(1)
 const guide=panel.locator('li').filter({has:page.getByText(sourceRefs[0]!.title,{exact:true})})
 await guide.getByRole('button',{name:'View',exact:true}).click()
 const reader=page.getByRole('dialog',{name:'Retained source review',exact:true})
 await expect(reader).toHaveClass(/page-modal-fullscreen/)
 await expect(reader.getByTestId('retained-source-body')).toContainText('Network components include hosts')
 await expect(reader.getByRole('button',{name:'Download PDF',exact:true})).toBeInViewport()
 const box=await reader.boundingBox(),viewport=page.viewportSize()
 const geometry=await reader.evaluate(node=>{const rect=node.getBoundingClientRect(),overlay=node.closest('.overlay-backdrop')!,overlayStyle=getComputedStyle(overlay),modalStyle=getComputedStyle(node);return {rect:{x:rect.x,y:rect.y,width:rect.width,height:rect.height},overlay:{padding:overlayStyle.padding,alignItems:overlayStyle.alignItems,justifyContent:overlayStyle.justifyContent,zIndex:overlayStyle.zIndex},modal:{width:modalStyle.width,height:modalStyle.height,maxHeight:modalStyle.maxHeight}}})
 expect(box&&viewport&&Math.abs(box.x)<1&&Math.abs(box.y)<1&&Math.abs(box.width-viewport.width)<2&&Math.abs(box.height-viewport.height)<2,JSON.stringify({box,viewport,geometry})).toBe(true)
 const download=page.waitForEvent('download');await reader.getByRole('button',{name:'Download retained copy',exact:true}).click();const file=await download
 expect((await readFile((await file.path())!)).toString()).toContain('<h1>Network components</h1>')
  await page.keyboard.press('Escape');await expect(reader).toHaveCount(0);await expect(panel).toBeVisible();await expect(guide.getByRole('button',{name:'View',exact:true})).toBeFocused()
 expect(fixture.generation).toHaveLength(0)
})

test('opening a fullscreen retained source clears a page-relative Pulse perch',async({page},info)=>{
 const fixture=await retainedSourcesUI(page)
 await page.goto('/#/syllabus?tab=builder')
 const mascot=page.locator('[data-pulse-ui="mascot"]'),course=page.getByRole('combobox',{name:'Course',exact:true})
 const client=info.project.name==='mobile'?await page.context().newCDPSession(page):null
 // The page scrolls smoothly, so a trial click can hit the field while it is
 // still on its way under the top bar, where a drop is refused. Put it in the
 // middle at once, let the launcher settle, then measure both in one step.
 await expect(course).toBeVisible()
 await expect.poll(()=>course.evaluate(element=>{element.scrollIntoView({block:'center',behavior:'instant'});const rect=element.getBoundingClientRect();return Math.abs(rect.top+rect.height/2-innerHeight/2)<80})).toBe(true)
 await mascot.click({trial:true})
 const {from,to}=await page.evaluate(([dock,field])=>{const box=(element:Element)=>{const {x,y,width,height}=element.getBoundingClientRect();return {x,y,width,height}};return {from:box(dock!),to:box(field!)}},[await mascot.elementHandle(),await course.elementHandle()])
 if(client){
  const startX=from!.x+from!.width/2,startY=from!.y+from!.height/2,endX=to!.x+to!.width/2,endY=to!.y+to!.height/2,point=(x:number,y:number)=>[{x,y,id:1}]
  await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:point(startX,startY)})
  for(let step=1;step<=12;step++)await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:point(startX+(endX-startX)*step/12,startY+(endY-startY)*step/12)})
  await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await client.detach()
 }else{
  await page.mouse.move(from!.x+from!.width/2,from!.y+from!.height/2);await page.mouse.down();await page.mouse.move(to!.x+to!.width/2,to!.y+to!.height/2,{steps:16});await page.mouse.up()
 }
 await expect(page.getByRole('dialog',{name:'Pulse',exact:true})).toBeVisible();await expect(mascot).toHaveClass(/is-perched/)
 await page.getByRole('button',{name:'Close Pulse',exact:true}).click();await expect(page.getByRole('dialog',{name:'Pulse',exact:true})).toHaveCount(0)
 const {panel}=await openRetainedSources(page,fixture.syllabus.id)
 await panel.getByRole('button',{name:'Search and read sources',exact:true}).click();await expect(panel).toContainText('1 retained')
 const guide=panel.locator('li').filter({has:page.getByText(sourceRefs[0]!.title,{exact:true})}),view=guide.getByRole('button',{name:'View',exact:true})
 await view.evaluate(element=>(element as HTMLButtonElement).click())
 const reader=page.getByRole('dialog',{name:'Retained source review',exact:true});await expect(reader).toHaveClass(/page-modal-fullscreen/);await expect(mascot).not.toHaveClass(/is-perched/)
})

test('retained Markdown is readable, exports a formatted PDF and preserves the original bytes',async({page},info)=>{
 const fixture=await retainedSourcesUI(page,false),{panel}=await openRetainedSources(page,fixture.syllabus.id)
 const row=await attachFormattedSource(page)
 await expect(row.getByRole('button',{name:'View',exact:true})).toBeVisible();await row.getByRole('button',{name:'View',exact:true}).click()
 const dialog=page.getByRole('dialog',{name:'Retained source review',exact:true}),body=dialog.getByTestId('retained-source-body')
 await expect(dialog).toHaveClass(/page-modal-fullscreen/)
 await expect(body.getByRole('heading',{name:'Guided explanation',exact:true})).toBeVisible()
 await expect(body.locator('strong').first()).toHaveText('Hosts');await expect(body.getByRole('table')).toHaveCount(1)
 await expect(body).not.toContainText('###');await expect(dialog.locator('details')).toHaveJSProperty('open',false)
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
 const pdfEvent=page.waitForEvent('download');await dialog.getByRole('button',{name:'Download PDF',exact:true}).click();const pdf=await pdfEvent
 await pdf.saveAs(info.outputPath('retained-reading-copy.pdf'));const bytes=await readFile((await pdf.path())!)
 expect(bytes.subarray(0,5).toString()).toBe('%PDF-');const extracted=await extractText(new Uint8Array(bytes),{mergePages:true})
 expect(extracted.text).toContain('Guided explanation');expect(extracted.text).toContain('Original SHA-256');expect(extracted.text).not.toContain('###');expect(extracted.text).not.toContain('**Hosts**')
 const originalEvent=page.waitForEvent('download');await dialog.getByRole('button',{name:'Download retained copy',exact:true}).click()
 const original=await originalEvent;expect((await readFile((await original.path())!)).toString()).toBe(formattedSourceText);expect(fixture.snapshots).toHaveLength(1)
  await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await expect(panel).toBeVisible();await expect(page.getByRole('dialog',{name:'Manage teaching plan',exact:true}).locator(':focus')).toHaveCount(1)
})

test('manual source reading works without a model, reports progress, retains book copies and preserves immutable refresh versions',async({page})=>{
 const fixture=await retainedSourcesUI(page,false),{panel}=await openRetainedSources(page,fixture.syllabus.id)
 const release=fixture.holdRead();try{await panel.getByRole('button',{name:'Search and read sources',exact:true}).click();await expect(panel.getByRole('status')).toContainText('Searching, retaining and indexing sources')}finally{release()}
 await expect(panel).toContainText('1 retained');expect(fixture.generation).toHaveLength(0)
 const reads=fixture.reads.filter(title=>title===sourceRefs[0]!.title).length;await panel.getByRole('button',{name:'Search and read sources',exact:true}).click();await expect(panel.getByRole('button',{name:'Search and read sources',exact:true})).toBeEnabled();expect(fixture.reads.filter(title=>title===sourceRefs[0]!.title)).toHaveLength(reads)
 await panel.getByRole('button',{name:`Source actions for ${sourceRefs[1]!.title}`,exact:true}).click();await page.getByRole('menuitem',{name:'Attach readable copy',exact:true}).click()
 const pdf=Buffer.from(makePdf([['Sample Networks Book',sourceRefs[1]!.title],[sourceRefs[1]!.title,sourceRefs[1]!.publisher]]))
 await panel.getByLabel('Attach readable reference copy',{exact:true}).setInputFiles({name:'sample-book.pdf',mimeType:'application/pdf',buffer:pdf});await expect(panel).toContainText('2 retained')
 fixture.advanceEdition();await panel.getByRole('button',{name:`Source actions for ${sourceRefs[0]!.title}`,exact:true}).click();await page.getByRole('menuitem',{name:'Search or read again',exact:true}).click();await expect(panel).toContainText('2 saved versions');expect(fixture.snapshots).toHaveLength(3)
 await panel.getByRole('button',{name:`Source actions for ${sourceRefs[0]!.title}`,exact:true}).click();await page.getByRole('menuitem',{name:'Remove retained version',exact:true}).click();await page.getByRole('dialog',{name:'Remove retained source version'}).getByRole('button',{name:'Remove retained version',exact:true}).click();await expect(panel).not.toContainText('2 saved versions');expect(fixture.snapshots).toHaveLength(2)
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
})
