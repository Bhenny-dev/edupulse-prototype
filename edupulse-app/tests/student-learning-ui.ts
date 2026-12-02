import {expect,type Page} from '@playwright/test'
import {monitoringUI,monitoringStore} from './monitoring-fixture'
import {adminReloadUI} from './admin-reload-fixture'
export async function studentLearningUI(page:Page,support=false){
 page.setDefaultTimeout(10000)
 const store=monitoringStore();store.records.courses[0].instructor_name='Rowan Sample Instructor';store.records.publications[0].title='Advanced variables reading';store.records.attempts=store.records.attempts.slice(0,1)
 if(support){await adminReloadUI(page,'student');await page.route('**/api/ai?action=academic',r=>r.fulfill({json:store.records}));await page.route('**/api/ai?action=workspace*',r=>r.fulfill({json:{mode:'cloud',revision:1,data:store.workspace}}))}else await monitoringUI(page,'student',store)
 const sets:any[]=[],attempts:any[]=[],commands:any[]=[]
 await page.route('**/api/ai?action=practice',async route=>{
  const input=route.request().postDataJSON();commands.push(input)
  if(input.operation==='list')return route.fulfill({json:{sets,attempts}})
  if(input.operation==='customize'||input.operation==='regenerate'){
   const parent=sets.find(set=>set.id===input.set)
   const context=parent?.context||{...input.context,materials:input.context.materials.map((ref:any)=>{
    const material=store.records.publications.find(item=>item.id===ref.publication)!
    return {...ref,week:material.week,title:material.title}
   })}
   const set={id:crypto.randomUUID(),session_id:parent?.session_id||crypto.randomUUID(),course_id:store.records.courses[0].id,context,
    title:parent?'New sample practice':'Sample advanced practice',is_test:support,
    questions:(parent ? ['A name can refer to a value stored earlier.', 'A variable can be reassigned during a program.', 'A program can reuse a value through its variable name.']
      : ['A variable can hold a value for later use.', 'Reassigning a variable can change its stored value.', 'A saved value can be read through its variable name.'])
      .map(text=>({text,options:context.format==='true_false'?['True','False']:['Option A','Option B','Option C','Option D']}))}
   sets.push(set);return route.fulfill({json:set})
  }
  if(input.operation==='generate'){const set={id:'99999999-1111-4111-8111-111111111111',course_id:'a'.repeat(32),publication_id:store.records.publications[0].id,title:'Sample advanced practice',questions:[1,2,3].map(i=>({text:`Apply the sample concept in scenario ${i}`,options:['Option A','Option B','Option C','Option D']}))};sets.push(set);return route.fulfill({json:set})}
  if(input.operation==='submit'){const set=sets.find(set=>set.id===input.set); const result={id:crypto.randomUUID(),set_id:input.set,score:input.responses.filter((x:number)=>x===0).length,max_score:3,submitted_at:new Date().toISOString(),is_test:support,feedback:input.responses.map((answer:number,index:number)=>({correct:answer===0,answer:set.questions[index].options[answer],expected:[set.questions[index].options[0]],topic:index===0?'Control flow':'Variables',explanation:'This choice follows the example in the reading.'}))};attempts.push(result);return route.fulfill({json:result})}
  throw Error('Unexpected practice command')
 })
 return {store,sets,attempts,commands}
}
export async function adminAssessmentDemoScene(page:Page,shot:()=>Promise<unknown>=async()=>{}){
 const fixture=await studentLearningUI(page,true),records=fixture.store.records
 records.attempts=[];records.sessions=[]
 const publication=records.publications.find((item:any)=>item.type==='assessment')!
 const questions=(publication.content as any).questions
 questions[2]={...questions[2],type:'short_answer',responseFormat:'matching',text:'Match terms to their roles.\n\n1. Criterion\n2. Observation\n3. Limitation\n\nA. A factor that restricts the conclusion\nB. The standard used to evaluate a result\nC. What actually happened during the application',options:[],explanation:'Expected pairs are 1-B, 2-C and 3-A.'}
 const studentId='22222222-2222-4222-8222-222222222222',studentEmail='sample1@example.invalid'
 const commands:any[]=[]
 await page.route('**/api/ai?action=academic',async route=>{
  if(route.request().method()==='GET')return route.fulfill({json:records})
  const command=route.request().postDataJSON();commands.push(command)
  if(command.operation==='start'){
   const session={id:'88888888-1111-4111-8111-111111111111',publication_id:publication.id,source_version:String(publication.source_version),attempt_no:1,started_at:new Date().toISOString()}
   records.sessions!.push({...session,student_id:studentId,student_email:studentEmail})
   return route.fulfill({json:session})
  }
  if(command.operation==='respond'){
   const questionScores=questions.map((question:any,index:number)=>question.type==='short_answer'?0:command.responses[index]===0?1:0)
   const attempt={id:'99999999-1111-4111-8111-111111111111',publication_id:publication.id,source_version:publication.source_version,student_id:studentId,student_email:studentEmail,score:questionScores.reduce((total:number,score:number)=>total+score,0),max_score:questions.length,submitted_at:new Date().toISOString(),attempt_no:1,grading_status:questions.some((question:any)=>question.type==='short_answer')?'pending_review':'graded',answers:command.responses,question_scores:questionScores,is_test:true,admin_actor_id:'fe67b9d2-719b-4b10-91cd-76031ab115fe'}
   records.attempts.push(attempt)
   return route.fulfill({json:attempt})
  }
  if(command.operation==='feedback'){
   const attempt=records.attempts.find(row=>row.id===command.attempt)!
   return route.fulfill({json:{attempt:command.attempt,available:true,explanations:true,grading_status:attempt.grading_status,questions:questions.map((question:any,index:number)=>({index,type:question.type||'multiple_choice',response:attempt.answers?.[index],correctIndex:question.type==='short_answer'?null:0,status:question.type==='short_answer'?'awaiting_review':attempt.answers?.[index]===0?'correct':'incorrect',explanation:question.explanation||'The published key selects the first option.'}))}})
  }
  return route.fulfill({json:{opened:true}})
 })
 page.on('dialog',dialog=>dialog.accept())
 await page.goto('/#/courseware');await page.getByRole('region',{name:'Your classes'}).getByRole('button',{name:/^Open IT 102 /}).click()
 await page.getByRole('region',{name:'Week '+publication.week,exact:true}).getByRole('button',{name:/^Open topic/}).first().click()
 await page.getByRole('navigation',{name:'Topic sections'}).getByRole('button',{name:'Assessments',exact:true}).click()
 await page.getByRole('button',{name:'Open assessment',exact:true}).first().click()
 const dialog=page.getByRole('dialog',{name:publication.title,exact:true})
 await dialog.getByRole('button',{name:'Start assessment',exact:true}).click()
 await dialog.getByLabel('Question 1: Option A',{exact:true}).check()
 await dialog.getByLabel('Question 2: Option B',{exact:true}).check()
 for(const [question,answer] of [['1','B'],['2','C'],['3','A']]){
  await dialog.getByRole('button',{name:new RegExp(`^Question ${question}:`)}).click()
  await dialog.getByRole('button',{name:new RegExp(`^Answer ${answer}:`)}).click()
 }
 await dialog.getByRole('button',{name:'Confirm and submit responses',exact:true}).click()
 await expect(dialog.locator('.academic-result')).toContainText('Score pending review')
 const review=dialog.getByRole('group',{name:'Answer review for attempt 1',exact:true})
 await expect(review.getByRole('listitem').first()).toContainText('Correct answer: Option A')
 await expect(review.getByRole('listitem').nth(1)).toContainText('Your answer: Option B')
 await expect(review.getByRole('listitem').nth(2)).toContainText('Your answer: 1-B 2-C 3-A')
 await expect(review.getByRole('listitem').nth(2)).toContainText('Expected answer and instructor marking guide: Expected pairs are 1-B, 2-C and 3-A.')
 expect(commands.filter(command=>['start','respond','feedback'].includes(command.operation)).every(command=>command.adminTest===true)).toBe(true)
 expect(commands.find(command=>command.operation==='respond').responses).toEqual([0,1,'1-B\n2-C\n3-A'])
 expect(records.attempts).toHaveLength(1)
 await dialog.locator('.page-modal-body').evaluate((element:any)=>{element.scrollTop=0})
 await shot()
 return {fixture,commands,publication,records}
}
export async function studentLearningScene(page:Page,shot:((name:string)=>Promise<void>)=async()=>{}){
 const fixture=await studentLearningUI(page)
 await page.goto('/#/courseware');await expect(page.getByRole('heading',{name:'Home',exact:true})).toBeVisible({timeout:20000});await expect(page.getByRole('region',{name:'Your classes'})).toContainText('Rowan Sample Instructor');await shot('01-course-cards')
 await page.getByRole('region',{name:'Your classes'}).getByRole('button',{name:/^Open IT 102 /}).click();await page.reload({waitUntil:'domcontentloaded',timeout:20000});await expect(page.getByRole('button',{name:'Close class and return to Home',exact:true})).toBeVisible();await shot('02-delivered-course')
 await page.getByRole('region',{name:'Week 1',exact:true}).getByRole('button',{name:/^Open topic/}).first().click()
 await page.getByRole('button',{name:'Open material',exact:true}).first().click();await expect(page.getByRole('region',{name:'Opened courseware',exact:true})).toBeVisible();await shot('03-material-reader');await page.keyboard.press('Escape')
 await practiceSessionScene(page, shot, fixture)
 await page.goto('/#/dashboard');await expect(page.getByRole('heading',{name:'Home',exact:true})).toBeVisible();await expect(page.getByRole('region',{name:'Your classes'})).toContainText('Rowan Sample Instructor');await shot('07-student-dashboard')
 await page.goto('/#/performance');await expect(page.getByRole('heading',{name:'Performance',exact:true})).toBeVisible();await shot('08-student-performance')
}

export async function practiceSessionScene(page:Page,shot:((name:string)=>Promise<void>)=async()=>{},existing?:Awaited<ReturnType<typeof studentLearningUI>>){
 const fixture=existing||await studentLearningUI(page)
 await page.goto('/#/assessment')
 await expect(page.getByRole('heading',{name:'Practice Assessments',exact:true})).toBeVisible()
 await expect(page.getByRole('heading',{name:/Instructor assessments to take|Instructor assessment results/})).toHaveCount(0)
 const material=fixture.store.records.publications[0]
 await page.getByRole('combobox',{name:'Course',exact:true}).selectOption(material.course_id)
 await page.getByRole('combobox',{name:'Week',exact:true}).selectOption(String(material.week))
 await page.getByRole('combobox',{name:'Assessment format',exact:true}).selectOption('true_false')
 await page.getByRole('checkbox',{name:material.title,exact:true}).check()
 await shot('22-practice-builder')
 await page.getByRole('button',{name:'Generate practice',exact:true}).click()
 const dialog=page.getByRole('dialog',{name:'Sample advanced practice',exact:true})
 await expect(dialog.getByRole('button',{name:'Save practice attempt'})).toBeVisible()
 await page.reload({waitUntil:'domcontentloaded',timeout:20000})
 await expect(dialog).toBeVisible()
 expect(fixture.commands.filter(c=>c.operation==='customize')).toHaveLength(1)
 await shot('04-practice-questions')
 for(let i=0;i<3;i++)await dialog.locator(`input[name="practice-${i}"]`).nth(i === 1 ? 1 : 0).check()
 await dialog.getByRole('button',{name:'Save practice attempt'}).click()
 await expect(dialog.getByText('Practice score 2/3')).toBeVisible()
 await expect(dialog.getByText('Areas to improve')).toBeVisible()
 await expect(dialog.getByText('Answer key · True').first()).toBeVisible()
 await shot('23-practice-feedback')
 await page.reload({waitUntil:'domcontentloaded',timeout:20000})
 await expect(dialog.getByText('Practice score 2/3')).toBeVisible()
 expect(fixture.commands.filter(c=>c.operation==='submit')).toHaveLength(1)
 await dialog.getByRole('button',{name:'Regenerate and retry'}).click()
 const variant=page.getByRole('dialog',{name:'New sample practice',exact:true})
 await expect(variant.getByRole('button',{name:'Save practice attempt'})).toBeVisible()
 for(let i=0;i<3;i++)await variant.locator(`input[name="practice-${i}"]`).first().check()
 await variant.getByRole('button',{name:'Save practice attempt'}).click()
 await expect(variant.getByText('Practice score 3/3')).toBeVisible()
 await variant.getByRole('button',{name:'Close practice'}).click()
 await expect(page.getByText('Practice 1: 2/3',{exact:true})).toBeVisible()
 await expect(page.getByText('Practice 2: 3/3',{exact:true})).toBeVisible()
 expect(fixture.sets[0].session_id).toBe(fixture.sets[1].session_id)
 expect(fixture.commands.find(c=>c.operation==='customize').context).toEqual({format:'true_false',materials:[{publication:material.id,version:material.source_version}]})
 expect(fixture.commands.find(c=>c.operation==='regenerate').set).toBe(fixture.sets[0].id)
 await shot('05-practice-improvement')
 expect(fixture.attempts.length).toBe(2)
}

export async function courseContentDialogScene(page:Page,shot:((name:string)=>Promise<void>)=async()=>{}){
 const fixture=await studentLearningUI(page)
 const selectedQuiz=fixture.store.records.publications.find(item=>item.title==='Functions quiz')
 fixture.store.records.sessions=(fixture.store.records.sessions||[]).filter(session=>session.publication_id!==selectedQuiz?.id)
 await page.goto('/#/courseware');await page.getByRole('region',{name:'Your classes'}).getByRole('button',{name:/^Open IT 102 /}).click()
 const tabs=page.getByRole('navigation',{name:'Student course sections',exact:true})
 for(const name of ['Stream','Scores','Teaching Material Access','Performance','Syllabus / Course Outline'])await expect(tabs.getByRole('button',{name,exact:true})).toBeVisible()
 await expect(page.getByRole('region',{name:'Weekly teaching materials and assessments'})).toBeVisible()
 await expect(page.getByRole('heading',{name:'Class assessments',exact:true})).toHaveCount(0)
 await shot('10-teaching-materials-tab')
 await page.getByRole('region',{name:'Week 1',exact:true}).getByRole('button',{name:/^Open topic/}).first().click()
 await page.getByRole('button',{name:'Open material',exact:true}).first().click();const reader=page.getByRole('dialog',{name:'Advanced variables reading',exact:true});await expect(reader).toBeVisible();await page.reload({waitUntil:'domcontentloaded',timeout:20000});await expect(reader).toBeVisible();await page.keyboard.press('Escape');await expect(reader).toHaveCount(0)
 await page.getByRole('button',{name:'Close topic',exact:true}).click()
 await expect(tabs.getByRole('button',{name:'Stream',exact:true})).toHaveAttribute('aria-pressed','true')
 await tabs.getByRole('button',{name:'Scores',exact:true}).click();await expect(page.getByRole('region',{name:'Scores',exact:true})).toBeVisible();await shot('11-assessments-tab')
 const commands:any[]=[]
 await page.route('**/api/ai?action=academic',async r=>{if(r.request().method()==='GET')return r.fallback();const c=r.request().postDataJSON();commands.push(c);if(c.operation!=='start')return r.fallback();const session={id:'77777777-1111-4111-8111-111111111111',student_id:fixture.store.records.attempts[0].student_id,publication_id:c.publication,source_version:c.version,attempt_no:1,started_at:new Date().toISOString()};fixture.store.records.sessions=[session];return r.fulfill({json:session})})
 await page.getByRole('region',{name:'Scores',exact:true}).getByRole('button',{name:'Functions quiz',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Functions quiz',exact:true});await expect(dialog).toBeVisible();expect(commands.filter(command=>command.operation==='start')).toHaveLength(0)
 await dialog.getByRole('button',{name:'Start assessment',exact:true}).click()
 const questions=dialog.locator('.academic-question');await expect(questions).toHaveCount(3)
 for(const question of await questions.all())await expect(question).toBeVisible()
 await expect(dialog.getByRole('button',{name:/^(Next|Previous) question$/})).toHaveCount(0);await expect(dialog.getByRole('navigation',{name:'Question navigation',exact:true})).toHaveCount(0)
 const rect=await dialog.boundingBox();expect(rect!.y).toBeGreaterThanOrEqual(0);expect(rect!.y+rect!.height).toBeLessThanOrEqual((await page.evaluate(()=>innerHeight))+1);expect(rect!.x).toBeGreaterThanOrEqual(0);expect(rect!.width).toBeLessThanOrEqual(await page.evaluate(()=>innerWidth))
 await shot('12-all-assessment-questions');const count=commands.length;await page.reload({waitUntil:'domcontentloaded',timeout:20000});await expect(dialog).toBeVisible();await expect(dialog.getByRole('button',{name:'Confirm and submit responses',exact:true})).toBeDisabled();expect(commands.length).toBe(count)
 await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await expect(tabs.getByRole('button',{name:'Scores',exact:true})).toHaveAttribute('aria-pressed','true')
}
