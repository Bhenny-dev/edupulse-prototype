import {expect,type Page} from '@playwright/test'
import {instructorCourseUI} from '../instructor-course-fixture'
import {passageKey} from '../../src/lib/rag/draftPassages'
import {makePdf} from '../fixtures'
import {createHash} from 'node:crypto'

export async function draftPassagesScene(page:Page,phone=false){
  const fixture=await instructorCourseUI(page)
  const workspace=fixture.getWorkspace() as any
  const folder='../feature-documentation/system-manual/44-instructor-course-workspace/'
  const prefix=phone?'phone-':''
  const quote='A variable stores a value.'
  const pdf=Buffer.from(makePdf([['Programming notes','Section 1. Reading code'],['Section 2. Named values',quote,'Assignment updates the stored value.']]))
  const sha256=createHash('sha256').update(pdf).digest('hex')
  const retained={id:'88888888-8888-4888-8888-888888888888',sha256}
  const attachment={path:'11111111-1111-4111-8111-111111111111/88888888-8888-4888-8888-888888888888/variables.pdf',name:'variables.pdf'}
  await page.route('**/api/ai?*',async route=>{
    const url=new URL(route.request().url()),action=url.searchParams.get('action')
    if(route.request().method()==='POST'&&action==='syllabus-sources'&&route.request().postDataJSON()?.operation==='open')return route.fulfill({json:{name:attachment.name,mime:'application/pdf',sha256,base64:pdf.toString('base64')}})
    if(route.request().method()==='POST'&&action==='teaching-files'&&route.request().postDataJSON()?.path===attachment.path)return route.fulfill({json:{url:new URL('/__fixture/variables.pdf',url).href}})
    return route.fallback()
  })
  await page.route('**/__fixture/variables.pdf',route=>route.fulfill({contentType:'application/pdf',body:pdf}))
  const lesson=workspace.content.lesson.content,quiz=workspace.content.quiz.content,after=' Assignment updates the stored value.'
  lesson.ai={sources:[{id:'programming-source',title:'Programming source',page:2,citation:1,text:quote}],
    passages:[{key:passageKey(lesson.sections[0]),title:'Programming source',location:'Named values · Page 2',quote,before:'',after,page:2,retained}]}
  // The first question comes from the lesson text, the second from a file attached to the lesson, the third has no recorded source.
  quiz.ai={passages:[{key:passageKey(quiz.questions[0]),title:'Variables lesson',location:'Named values',quote,before:'',after:' Choose a descriptive name for each value.'},
    {key:passageKey(quiz.questions[1]),title:'Variables lesson',location:'variables.pdf · Page 2',quote,before:'',after,page:2,attachment}]}
  fixture.setWorkspace(workspace)
  const path='/#/courseware?course='+fixture.syllabus.id+'&tab=materials'
  for(const [key,title,item,file] of [['lesson','Variables lesson','section 1','teaching-source-passage'],['quiz','Variable check','question 1','assessment-source-passage']]){
    await page.goto(path)
    const topic=page.locator('[data-topic="variables"]')
    await expect(topic).toBeVisible()
    if(await topic.getAttribute('open')===null)await topic.locator('summary').click()
    await topic.locator('.instructor-sequence-item').filter({has:page.getByText(title!,{exact:true})}).getByRole('button',{name:'Open',exact:true}).click()
    const note=(name:string)=>page.getByRole('dialog',{name:'Source of '+name,exact:true})
    await page.getByRole('button',{name:'Source passage of '+item,exact:true}).click()
    await page.reload()
    await expect(note(item!).locator('mark').first()).toHaveText(quote)
    if(key==='quiz')await expect(note(item!).getByRole('heading',{name:'This lesson section comes from'})).toBeVisible()
    await page.screenshot({path:folder+prefix+file+'.png',animations:'disabled'})
    if(key==='quiz'){
      await note(item!).getByRole('button',{name:'Close source passage'}).click()
      await page.getByRole('button',{name:'Source passage of question 2',exact:true}).click()
    }
    const opened=note(key==='quiz'?'question 2':item!)
    await opened.getByRole('button',{name:'Open original at passage'}).click()
    const reader=page.getByRole('dialog',{name:'Original source reference'})
    await expect(reader).toHaveClass(/page-modal-fullscreen/)
    await expect(reader.getByRole('button',{name:'Download original',exact:true})).toBeVisible()
    const originalMark=reader.locator('[data-page="2"] .cited-pdf-mark').first()
    await expect(originalMark).toBeInViewport()
    await page.reload()
    await expect(reader.getByText('Highlighted on page 2')).toBeVisible()
    await expect(reader.locator('[data-page="2"]')).toHaveAttribute('data-drawn','true')
    await expect(originalMark).toBeInViewport()
    if(key==='quiz')await reader.screenshot({path:folder+prefix+'assessment-original-source.png',animations:'disabled'})
    await reader.getByRole('button',{name:'Close original source'}).click()
    await opened.getByRole('button',{name:'Close source passage'}).click()
    if(key==='lesson'&&!phone){
      await page.getByRole('button',{name:'Presentation',exact:true}).click()
      await page.getByRole('button',{name:'Next slide'}).click()
      const button=page.getByRole('button',{name:'Source passage of section 1',exact:true})
      await expect(button).toBeVisible()
      await button.evaluate(node=>node.scrollIntoView({behavior:'instant',block:'center'}))
      await page.screenshot({path:folder+'slide-source-passage.png',animations:'disabled'})
    }
    await page.getByRole('button',{name:'Close course content'}).click()
  }
  await page.goto(path)
  await page.getByRole('button',{name:'Source actions for Programming source'}).click()
  await page.getByRole('menuitem',{name:'Attach source link'}).click()
  const url=page.getByLabel('Source URL')
  await url.fill('https://example.edu/x')
  await page.reload()
  await expect(url).toHaveValue('')
  await url.fill('https://example.edu/x')
  await page.getByRole('button',{name:'Read and attach link'}).scrollIntoViewIfNeeded()
  await page.screenshot({path:folder+prefix+'attach-source-url.png',animations:'disabled'})
  const saved=page.waitForRequest(request=>request.url().includes('action=syllabus-sources') && request.postDataJSON()?.operation==='attach-link')
  await page.getByRole('button',{name:'Read and attach link'}).click()
  expect((await saved).postDataJSON().url).toBe('https://example.edu/x')
  await expect(url).toHaveCount(0)
}
