import {expect,type Page} from '@playwright/test'
import {retainedSourcesUI,sourceRefs,sourceLesson} from './retained-sources-fixture'

export async function sectionReferenceScene(page:Page,capture:((name:string)=>Promise<void>)=async()=>{}) {
 const fixture=await retainedSourcesUI(page)
 const first={id:'shared-network-scope',ilos:'Identify network components and explain their roles.',contents:['Network components'],activities:'',assessments:'',assessmentTypes:['Multiple choice'],resources:[{name:sourceRefs[0]!.title,url:sourceRefs[0]!.url}]}
 const second={...first,id:'second-network-scope',assessmentTypes:['Essay'],resources:[{name:sourceRefs[2]!.title,url:sourceRefs[2]!.url}]}
 const syllabus={...fixture.syllabus,onlineReferences:[],courseOutline:[{week:1,resources:[{name:'Removed weekly reference',url:'https://removed.example.org/obsolete'}],sections:[first,second]},{week:2,sections:[first]}]}
 fixture.setWorkspace({...fixture.getWorkspace(),syllabi:[syllabus]})
 await page.goto(`/#/courseware?course=${fixture.syllabus.id}&week=1&tab=materials`)
 const panel=page.locator('.syllabus-sources');if(!await panel.evaluate(element=>(element as HTMLDetailsElement).open))await panel.locator('summary').click()
 await expect(panel.locator('li')).toHaveCount(3)
 await expect(panel).toContainText(sourceRefs[0]!.title);await expect(panel).toContainText(sourceRefs[2]!.title)
 await expect(panel).not.toContainText('Removed weekly reference')
 await capture('section-reference-links')
 await panel.getByRole('button',{name:'Search and read sources',exact:true}).click()
 await expect(panel).toContainText('Source search or reading unavailable')
 await expect(panel.getByRole('button',{name:'Search and read sources',exact:true})).toBeEnabled()
 expect(fixture.snapshots).toHaveLength(1)
 await capture('section-reference-prepared')
 const topic=page.locator('[data-week="1"] [data-topic="shared-network-scope"]')
 if(!await topic.evaluate(element=>(element as HTMLDetailsElement).open))await topic.locator('summary').click()
 await topic.getByRole('button',{name:'Generate teaching material with AI',exact:true}).click()
 const form=page.getByRole('form',{name:'Add teaching material',exact:true})
 await form.getByRole('button',{name:'Generate draft',exact:true}).click()
 await expect(page.getByRole('dialog',{name:/Network components.*teaching material/})).toBeVisible({timeout:30000})
 expect(fixture.generation.length).toBeGreaterThan(0)
 for(const input of fixture.generation){expect(input.syllabusReferences.map((ref:any)=>ref.url).filter(Boolean)).toEqual([sourceRefs[0]!.url]);expect(input.syllabusReferences.some((ref:any)=>ref.title===sourceRefs[1]!.title&&ref.url==='')).toBe(true);expect(JSON.stringify(input)).not.toContain('removed.example.org')}
 const calls=fixture.generation.length;await page.reload()
 await expect(panel.locator('li')).toHaveCount(3);await expect(panel).toContainText('Retained')
 expect(fixture.generation).toHaveLength(calls)
}
export async function sourceSelectionScene(page:Page,capture:((name:string)=>Promise<void>)=async()=>{}) {
 const fixture=await retainedSourcesUI(page)
 const networkTopic={id:'network-components',ilos:'Identify network components and explain their roles.',contents:['Network components'],activities:'Guided discussion',assessments:'Explain the device roles.',assessmentTypes:['Multiple choice'],resources:[{name:sourceRefs[0]!.title,url:sourceRefs[0]!.url}]}
 const syllabus={...fixture.syllabus,courseOutline:[{week:1,sections:[networkTopic]}]}
 fixture.setWorkspace({...fixture.getWorkspace(),syllabi:[syllabus]})
 await page.route('**/api/ai?action=chat',async route=>{
  const input=route.request().postDataJSON();expect(input.task).toBe('draft');expect(input.attachments[0].text).toContain('Network components');expect(input.message).toContain('Generated passage:')
  await route.fulfill({json:{requestId:'synthetic-source-explanation',mode:'generated',answer:'Synthetic explanation: the selected teaching text uses the retained guide’s distinction between hosts, switches and routers. This sample demonstrates source context in Pulse.',sources:[]}})
 })
 await page.goto(`/#/courseware?course=${fixture.syllabus.id}&tab=materials`)
 const panel=page.locator('.syllabus-sources');if(!await panel.evaluate(element=>(element as HTMLDetailsElement).open))await panel.locator('summary').click()
 await panel.getByRole('button',{name:'Search and read sources',exact:true}).click()
 await expect(panel).toContainText('Retained')
 const snapshot=fixture.snapshots.find(row=>row.reference.url===sourceRefs[0]!.url)!
 expect(snapshot).toBeTruthy()
 const itemId='network-components-generated-draft'
 const item={syllabusId:syllabus.id,week:1,type:'material',status:'draft',position:3072,content:{title:'Network components and classroom connections',courseTopicId:networkTopic.id,courseItemId:itemId,sections:[{heading:'Network component roles',body:sourceLesson}],ai:{sources:[{citation:1,title:sourceRefs[0]!.title,text:snapshot.text,retained:{id:snapshot.id,sha256:snapshot.sha256,reference:sourceRefs[0]}}]}}}
 fixture.setWorkspace({...fixture.getWorkspace(),content:{...(fixture.getWorkspace() as any).content,[itemId]:item}})
 await page.reload()
 await page.goto(`/#/courseware?course=${fixture.syllabus.id}&tab=materials&item=${itemId}`)
 const generated=page.getByRole('dialog',{name:'Network components and classroom connections',exact:true})
 await expect(generated).toBeVisible({timeout:30000})
 await expect(generated.locator('.doc-viewer-text')).toContainText('Network components')
 const select=async(start:number,end:number)=>{
  const selected=await page.locator('.doc-viewer-text').first().evaluate((element,{start,end})=>{const walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT),node=walker.nextNode()!,range=document.createRange();range.setStart(node,start);range.setEnd(node,Math.min(end,node.textContent!.length));window.getSelection()!.removeAllRanges();window.getSelection()!.addRange(range);return range.toString()},{start,end})
  await page.locator('.doc-viewer-text').first().dispatchEvent('mouseup');return selected
 }
 const first=await select(0,120)
 await page.getByRole('button',{name:'Find source for selection',exact:true}).click()
 const popup=page.getByRole('dialog',{name:'Source basis for selected passage',exact:true})
 await expect(popup.locator('mark').first()).toContainText('Network components')
 await expect(popup.locator('blockquote')).toHaveText(first)
 await capture('source-popover')
 const second=await select(140,260);expect(second).not.toBe(first);await expect(popup.locator('blockquote')).toHaveText(first)
 await expect(popup.getByRole('button',{name:'Update source basis',exact:true})).toBeEnabled()
 await capture('source-popover-update-action')
 await popup.getByRole('button',{name:'Update source basis',exact:true}).click()
 await expect(popup.locator('blockquote')).toHaveText(second);await expect(popup.locator('mark').first()).toBeVisible()
 await capture('source-popover-updated')
 await page.reload();await expect(popup.locator('mark').first()).toBeVisible();expect(fixture.generation).toHaveLength(0)
 await popup.getByRole('button',{name:'Explain in Pulse',exact:true}).first().click()
 await expect(page.getByRole('dialog',{name:'Pulse',exact:true})).toContainText('Synthetic explanation:')
 await capture('source-in-pulse')
 return fixture
}


export async function teachingAttachmentScene(page:Page,capture:()=>Promise<void>=async()=>{}) {
 const fixture=await retainedSourcesUI(page);await page.goto(`/#/courseware?course=${fixture.syllabus.id}&tab=materials`)
 const topic=page.locator('[data-week="1"] [data-topic="variables"]');if(!await topic.evaluate(element=>(element as HTMLDetailsElement).open))await topic.locator('summary').click()
 await topic.getByRole('button',{name:'Add teaching material',exact:true}).click()
 const form=page.getByRole('form',{name:'Add teaching material',exact:true})
 await form.getByLabel('Add as',{exact:true}).selectOption('file')
 await form.getByLabel('Title',{exact:true}).fill('Classroom guide')
 await form.getByLabel('Teaching files').setInputFiles({name:'classroom-guide.txt',mimeType:'text/plain',buffer:Buffer.from('Network components include hosts, switches and routers. Label the classroom network and explain how a switch forwards local frames while a router connects different networks. Check the device roles against the diagram.')})
 await form.getByRole('button',{name:'Save material draft',exact:true}).click()
 const item=page.getByRole('dialog',{name:'Classroom guide',exact:true});await expect(item).toBeVisible();expect(fixture.generation).toHaveLength(0)
 await expect(item.getByRole('region',{name:'Original file classroom-guide.txt',exact:true})).toContainText('Network components include hosts, switches and routers.')
 expect(fixture.teachingUploads).toHaveLength(1);expect(fixture.teachingUploads[0]).toMatchObject({operation:'upload',syllabusId:fixture.syllabus.id,name:'classroom-guide.txt'})
 await capture()
 await page.reload();await expect(page.getByRole('dialog',{name:'Classroom guide',exact:true}).getByRole('region',{name:'Original file classroom-guide.txt',exact:true})).toContainText('Network components include hosts, switches and routers.');expect(fixture.generation).toHaveLength(0)
}

export async function assessmentFormatsScene(page:Page,capture:()=>Promise<void>=async()=>{}) {
 const fixture=await retainedSourcesUI(page),id='sample-seven-format-assessment'
 const topicOutline={id:'network-components',ilos:'Identify network components and explain their roles.',contents:['Network components'],activities:'Guided discussion',assessments:'Explain the device roles.',assessmentTypes:['Enumeration','Matching type','Follow-along / Step-by-step documentation guide or criteria'],resources:[]}
 const questions=['List the three network components in the diagram.','Match each component with its forwarding role.','Document the steps for labelling the classroom network.'].map((text,index)=>({id:'q'+index,text,type:'short_answer',responseFormat:['enumeration','matching','follow_along'][index],options:[],topic:'Network components',explanation:'Instructor checks the response against the classroom diagram and source notes.'}))
 const syllabus={...fixture.syllabus,courseOutline:[{week:1,sections:[topicOutline]}]}
 fixture.setWorkspace({...fixture.getWorkspace(),syllabi:[syllabus],content:{[id]:{id,syllabusId:fixture.syllabus.id,week:1,type:'assessment',status:'draft',position:3072,content:{title:'Network components assessment',courseTopicId:topicOutline.id,courseItemId:id,questions}}}})
 await page.goto(`/#/courseware?course=${fixture.syllabus.id}&week=1&tab=materials`)
 const topic=page.locator('[data-week="1"] [data-topic="network-components"]');if(!await topic.evaluate(element=>(element as HTMLDetailsElement).open))await topic.locator('summary').click()
 await topic.locator('.instructor-sequence-item').filter({hasText:'Network components assessment'}).getByRole('button',{name:'Open',exact:true}).click()
 const selector=page.getByRole('combobox',{name:'Question 1 response type',exact:true})
 await expect(selector.locator('option')).toHaveText(['Multiple choice','True or false','Enumeration','Identification','Essay','Matching type','Follow-along / Step-by-step documentation guide or criteria'])
 await selector.selectOption('essay');await selector.scrollIntoViewIfNeeded();await capture()
 await page.getByRole('button',{name:'Save Assessment',exact:true}).click()
 await expect(page.getByRole('dialog',{name:'Network components assessment',exact:true})).toBeVisible()
 await page.reload();await expect(page.getByRole('dialog',{name:'Network components assessment',exact:true})).toBeVisible()
 await expect(page.getByRole('combobox',{name:'Question 1 response type',exact:true})).toHaveValue('essay');expect(fixture.generation).toHaveLength(0)
}
