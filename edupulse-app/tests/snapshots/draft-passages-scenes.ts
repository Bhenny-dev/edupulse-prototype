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
  for(const [key,item] of [['lesson',workspace.content.lesson.content.sections[0]],['quiz',workspace.content.quiz.content.questions[0]]]){
    workspace.content[key].content.ai={
      ...(key==='lesson'?{sources:[{id:'programming-source',title:'Programming source',page:2,citation:1,text:quote}]}:{}),
      passages:[{key:passageKey(item),title:key==='lesson'?'Programming source':'Variables lesson',location:'Named values · Page 2',quote,before:'',after:' Assignment updates the stored value.',page:2,...(key==='lesson'?{retained}:{attachment})}],
    }
  }
  fixture.setWorkspace(workspace)
  const path='/#/courseware?course='+fixture.syllabus.id+'&tab=materials'
  for(const [key,file] of [['lesson','teaching-source-passage'],['quiz','assessment-source-passage']]){
    if(key==='lesson')await page.goto(path+'&item=lesson')
    else {
      await page.goto(path)
      const topic=page.locator('[data-topic="variables"]')
      if(await topic.getAttribute('open')===null)await topic.locator('summary').click()
      await topic.locator('.instructor-sequence-item').filter({has:page.getByText('Variable check',{exact:true})}).getByRole('button',{name:'Open',exact:true}).click()
    }
    const button=page.getByRole('button',{name:'Source passage',exact:true}).first()
    if(!phone){await button.hover();await expect(page.getByRole('note').locator('mark')).toHaveText(quote)}
    await button.click()
    await page.reload()
    const note=page.getByRole('note').filter({hasText:quote})
    await expect(note.locator('mark')).toHaveText(quote)
    await note.scrollIntoViewIfNeeded()
    await page.screenshot({path:folder+prefix+file+'.png',animations:'disabled'})
    await note.getByRole('button',{name:'Open original at passage'}).click()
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
