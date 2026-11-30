import {expect,type Page} from '@playwright/test'
import {instructorCourseUI} from '../instructor-course-fixture'
import {passageKey} from '../../src/lib/rag/draftPassages'

export async function draftPassagesScene(page:Page,phone=false){
  const fixture=await instructorCourseUI(page)
  const workspace=fixture.getWorkspace() as any
  const folder='../feature-documentation/system-manual/44-instructor-course-workspace/'
  const prefix=phone?'phone-':''
  const quote='A variable stores a value.'
  for(const [key,item] of [['lesson',workspace.content.lesson.content.sections[0]],['quiz',workspace.content.quiz.content.questions[0]]]){
    workspace.content[key].content.ai={
      ...(key==='lesson'?{sources:[{id:'programming-source',title:'Programming source',page:2,citation:1,text:quote}]}:{}),
      passages:[{key:passageKey(item),title:key==='lesson'?'Programming source':'Variables lesson',location:key==='lesson'?'Page 2':'Named values',quote,before:'',after:' Assignment updates the stored value.'}],
    }
  }
  fixture.setWorkspace(workspace)
  const path='/#/courseware?course='+fixture.syllabus.id+'&tab=materials'
  for(const [key,file] of [['lesson','teaching-source-passage'],['quiz','assessment-source-passage']]){
    if(key==='lesson')await page.goto(path+'&item=lesson')
    else {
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
