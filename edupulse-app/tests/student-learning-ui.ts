import {expect,type Page} from '@playwright/test'
import {academicCommand} from '../server/domains/academic'
import {monitoringUI,monitoringStore} from './monitoring-fixture'
import {adminReloadUI} from './admin-reload-fixture'
export async function studentLearningUI(page:Page,support=false){
 page.setDefaultTimeout(10000)
 const store=monitoringStore();store.records.courses[0].instructor_name='Rowan Sample Instructor';store.records.publications[0].title='Advanced variables reading';store.records.attempts=store.records.attempts.slice(0,1)
 if(support){await adminReloadUI(page,'student');await page.route('**/api/ai?action=academic',r=>r.fulfill({json:store.records}));await page.route(/\/api\/ai\?(?:known=\d+&)?action=workspace$/,r=>r.fulfill({json:{mode:'cloud',revision:1,data:store.workspace}}))}else await monitoringUI(page,'student',store)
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
   const variants=parent ? ['A name can refer to a value stored earlier.', 'A variable can be reassigned during a program.', 'A program can reuse a value through its variable name.', 'A value may be replaced by another assignment.'] :
    ['A variable can hold a value for later use.', 'Reassigning a variable can change its stored value.', 'A saved value can be read through its variable name.', 'A name can be used to retrieve a stored value.']
   const set={id:crypto.randomUUID(),session_id:parent?.session_id||crypto.randomUUID(),course_id:store.records.courses[0].id,context,
    title:parent?'New sample practice':'Sample advanced practice',is_test:support,
    questions:variants.slice(0,context.itemCount||3).map(text=>({text,options:context.format==='true_false'?['True','False']:['Option A','Option B','Option C','Option D']}))}
   sets.push(set);return route.fulfill({json:set})
  }
  if(input.operation==='generate'){
   // Like the server: five cited questions; a finished quiz is saved under the teaching material it covers.
   const from=store.records.publications.find((item:any)=>item.id===input.publication)!,material=input.source==='assessment'?store.records.publications.find((item:any)=>item.type!=='assessment'&&item.content)!:from
   const id=crypto.randomUUID(),ref={publication:material.id,version:material.source_version}
   const set={id,session_id:id,course_id:store.records.courses[0].id,publication_id:material.id,context:{format:'multiple_choice',itemCount:5,materials:[{...ref,week:material.week,title:material.title}]},is_test:support,
    title:input.source==='assessment'?`Practice for ${from.title}`:'Sample advanced practice',questions:[1,2,3,4,5].map(i=>({text:`Apply the sample concept in scenario ${i}`,options:['Option A','Option B','Option C','Option D']}))}
   sets.push(set);return route.fulfill({json:set})
  }
  if(input.operation==='submit'){
   const set=sets.find(set=>set.id===input.set), material=set.context?.materials[0]
   const result={id:crypto.randomUUID(),set_id:input.set,score:input.responses.filter((x:number)=>x===0).length,max_score:set.questions.length,submitted_at:new Date().toISOString(),is_test:support,feedback:input.responses.map((answer:number,index:number)=>({correct:answer===0,answer:set.questions[index].options[answer],expected:[set.questions[index].options[0]],topic:index===0?'Control flow':'Variables',explanation:'This choice follows the example in the reading.',
    citation:material&&{...material,section:index===1?'Section 2 · Practice':'Section 1 · Variables',quote:index===1?'Declare a variable for a learner name.':'A variable stores a value.',before:'',after:index===1?'':' Use a descriptive name.'}}))}
   attempts.push(result);return route.fulfill({json:result})
  }
  throw Error('Unexpected practice command')
 })
 return {store,sets,attempts,commands}
}

export async function studentMaterialReaderBackScene(page: Page, capture: () => Promise<void> = async () => {}) {
 await page.emulateMedia({ reducedMotion: 'reduce' })
 const fixture = await studentLearningUI(page)
 const material = fixture.store.records.publications.find((item: any) => item.type === 'material')!
 await page.goto('/#/dashboard')
 await page.getByRole('button', { name: 'Open IT 102 - BSIT-1A Computer Programming 1', exact: true }).click()
 const classPage = page.getByRole('dialog', { name: /IT 102/ })
 await classPage.getByRole('region', { name: 'Week 1', exact: true }).getByRole('button', { name: /^Open topic/ }).click()
 const opener = page.getByRole('button', { name: 'Open material', exact: true }).first()
 await opener.click()
 const reader = page.getByRole('dialog', { name: material.title, exact: true })
 await expect(reader).toBeVisible()
 await page.goBack()
 await expect(reader).toHaveCount(0)
 await expect(opener).toBeFocused()
 await capture()
}

export async function practiceTopicScopeScene(page: Page, capture = async () => {}) {
 const fixture = await studentLearningUI(page)
 const { courses, publications } = fixture.store.records
 const original = publications[0]
 const topic = (id: string, title: string) => ({ id, contents: [title], ilos: '', assessments: '', activities: '', assessmentTypes: [] })
 courses[0].outline![0].sections = [topic('variables', 'Variables'), topic('conditionals', 'Conditional expressions')]
 original.content = { ...original.content, courseTopicId: 'variables' }
 const secondReading = { ...original, id: '7'.repeat(32), title: 'Worked assignment example' }
 publications.push(secondReading, {
  ...original, id: '8'.repeat(32), title: 'Branching lesson', content: { ...original.content, outlineSectionId: 'conditionals', courseTopicId: undefined },
 }, {
  ...original, id: '9'.repeat(32), title: 'Future variables reading', release_at: '2099-01-01T00:00:00Z',
 })

 await page.goto('/#/assessment', { waitUntil: 'domcontentloaded' })
 await page.getByRole('button', { name: /^Open practice for IT 102/ }).click()
 await page.getByRole('button', { name: 'Generate your first practice assessment' }).click()
 const week = page.getByRole('combobox', { name: 'Week', exact: true })
 const topics = page.getByRole('combobox', { name: 'Topic', exact: true })
 const materials = page.getByRole('group', { name: 'Teaching materials', exact: true })
 const generate = page.getByRole('button', { name: 'Generate practice', exact: true })
 const selectAll = materials.getByRole('button', { name: 'Select all listed materials', exact: true })
 await week.selectOption('1')
 await expect(materials.getByRole('checkbox')).toHaveCount(3)
 await expect(materials.getByRole('checkbox', { name: 'Future variables reading' })).toHaveCount(0)
 await selectAll.click()
 await expect(materials.getByRole('checkbox', { checked: true })).toHaveCount(3)

 await topics.selectOption('variables')
 await expect(materials.getByRole('checkbox', { name: 'Branching lesson' })).toHaveCount(0)
 await expect(materials.getByRole('checkbox', { checked: true })).toHaveCount(0)
 await expect(generate).toBeDisabled()
 await selectAll.click()
 await expect(materials.getByRole('checkbox', { checked: true })).toHaveCount(2)
 await capture()

 await materials.getByRole('checkbox', { name: original.title, exact: true }).uncheck()
 await generate.click()
 const practice = page.getByRole('dialog', { name: 'Sample advanced practice', exact: true })
 await expect(practice.getByRole('button', { name: 'Save practice attempt' })).toBeVisible()
 const generates = () => fixture.commands.filter(command => command.operation === 'customize')
 expect(generates()).toHaveLength(1)
 expect(generates()[0].context.materials).toEqual([{ publication: secondReading.id, version: secondReading.source_version }])
 await page.reload({ waitUntil: 'domcontentloaded' })
 await expect(practice).toBeVisible()
 expect(generates()).toHaveLength(1)
}

export async function adminAssessmentDemoScene(page:Page,shot:()=>Promise<unknown>=async()=>{},more=0){
 const fixture=await studentLearningUI(page,true),records=fixture.store.records
 records.attempts=[];records.sessions=[]
 const publication=records.publications.find((item:any)=>item.type==='assessment')!
 const questions=(publication.content as any).questions
 questions[2]={...questions[2],type:'short_answer',responseFormat:'matching',text:'Match terms to their roles.\n\n1. Criterion\n2. Observation\n3. Limitation\n\nA. A factor that restricts the conclusion\nB. The standard used to evaluate a result\nC. What actually happened during the application',options:[],explanation:'Expected pairs are 1-B, 2-C and 3-A.'}
 for(let index=0;index<more;index++)questions.push({text:`Statement ${index+1} follows the reading.`,type:'true_false',options:['True','False'],topic:questions[0].topic})
 const studentId='22222222-2222-4222-8222-222222222222',studentEmail='sample1@example.invalid'
 const commands:any[]=[]
 await page.route('**/api/ai?action=academic',async route=>{
  if(route.request().method()==='GET')return route.fulfill({json:records})
  const command=route.request().postDataJSON();commands.push(command)
  if(!academicCommand.safeParse(command).success)return route.fulfill({status:400,json:{error:{code:'INVALID_INPUT',message:'The server refuses this request.'}}})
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
 for(let index=0;index<more;index++)await dialog.getByLabel(`Question ${index+4}: True`,{exact:true}).check()
 await dialog.getByRole('button',{name:'Confirm and submit responses',exact:true}).click()
 await expect(dialog.locator('.academic-result')).toContainText('Score pending review')
 const review=dialog.getByRole('group',{name:'Answer review for attempt 1',exact:true})
 await expect(review.getByRole('listitem').first()).toContainText('Correct answer: Option A')
 await expect(review.getByRole('listitem').nth(1)).toContainText('Your answer: Option B')
 await expect(review.getByRole('listitem').nth(2)).toContainText('Your answer: 1-B 2-C 3-A')
 await expect(review.getByRole('listitem').nth(2)).toContainText('Expected answer and instructor marking guide: Expected pairs are 1-B, 2-C and 3-A.')
 expect(commands.filter(command=>['start','respond','feedback'].includes(command.operation)).every(command=>command.adminTest===true)).toBe(true)
 expect(commands.find(command=>command.operation==='respond').responses).toEqual([0,1,'1-B\n2-C\n3-A',...Array(more).fill(0)])
 expect(records.attempts).toHaveLength(1)
 await dialog.locator('.page-modal-body').evaluate((element:any)=>{element.scrollTop=0})
 await shot()
 return {fixture,commands,publication,records}
}
export async function studentLearningScene(page:Page,shot:((name:string)=>Promise<void>)=async()=>{}){
 const fixture=await studentLearningUI(page)
 await page.goto('/#/courseware');await expect(page.getByRole('heading',{name:'Home',exact:true})).toBeVisible({timeout:20000});await expect(page.getByRole('region',{name:'Your classes'})).toContainText('Rowan Sample Instructor')
 await page.getByRole('region',{name:'Your classes'}).getByRole('button',{name:/^Open IT 102 /}).click();await page.reload({waitUntil:'domcontentloaded',timeout:20000});await expect(page.getByRole('button',{name:'Close class and return to Home',exact:true})).toBeVisible();await shot('02-delivered-course')
 await page.getByRole('region',{name:'Week 1',exact:true}).getByRole('button',{name:/^Open topic/}).first().click()
 await page.getByRole('button',{name:'Open material',exact:true}).first().click();await expect(page.getByRole('region',{name:'Opened courseware',exact:true})).toBeVisible();await shot('03-material-reader');await page.keyboard.press('Escape')
 // Leave the nested reader, topic and class layers explicitly before opening
 // the separate Practice Assessments route. Reload restoration must not carry
 // a stale classroom modal over the route change.
 await page.getByRole('button',{name:'Close topic',exact:true}).click()
 await page.getByRole('button',{name:'Close class and return to Home',exact:true}).click()
 await practiceSessionScene(page, shot, fixture)
 await page.goto('/#/dashboard');await expect(page.getByRole('heading',{name:'Home',exact:true})).toBeVisible();await expect(page.getByRole('region',{name:'Your classes'})).toContainText('Rowan Sample Instructor')
 await page.goto('/#/performance');await expect(page.getByRole('heading',{name:'Performance',exact:true})).toBeVisible();await shot('08-student-performance')
}

export async function practiceSessionScene(page:Page,shot:((name:string)=>Promise<void>)=async()=>{},existing?:Awaited<ReturnType<typeof studentLearningUI>>){
 const fixture=existing||await studentLearningUI(page)
 const material=fixture.store.records.publications[0]
 const quiz=fixture.store.records.publications.find(item=>item.course_id===material.course_id&&item.type==='assessment'&&item.week===material.week)!
 quiz.content={...quiz.content,coverage:{materialIds:[material.id]}}
 fixture.store.records.courses.push({...fixture.store.records.courses[0],id:'practice-second-course',course_code:'IT 203',course_title:'Object Oriented Programming'})
 fixture.store.records.enrollments.push({...fixture.store.records.enrollments[0],course_id:'practice-second-course'})
 fixture.store.records.publications.push({...quiz,id:'practice-upcoming',title:'Upcoming variables check',content:null,delivery_mode:'block_schedule',
  delivery_state:'scheduled',delivery_open_at:'2099-01-01T00:00:00Z',practice_material_ids:[material.id]})
 await page.goto('/#/assessment')
 if(existing)await page.reload({waitUntil:'domcontentloaded'})
 await expect(page.getByRole('heading',{name:'Practice Assessments',exact:true})).toBeVisible()
 await expect(page.getByRole('heading',{name:/Instructor assessments to take|Instructor assessment results/})).toHaveCount(0)
 await expect(page.getByRole('heading',{name:'Build a practice assessment'})).toHaveCount(0)
 await expect(page.getByRole('button',{name:/^Open practice for IT 203/})).toBeVisible()
 await shot('25-practice-course-cards')
 await page.getByRole('button',{name:/^Open practice for IT 102/}).click()
 await page.getByRole('button',{name:'Generate your first practice assessment'}).click()
 await page.getByRole('combobox',{name:'Week',exact:true}).selectOption(String(material.week))
 await page.getByRole('combobox',{name:'Assessment format',exact:true}).selectOption('true_false')
 await page.getByRole('combobox',{name:'Number of questions',exact:true}).selectOption('4')
 await page.getByRole('checkbox',{name:material.title,exact:true}).check()
 await shot('22-practice-builder')
 await page.getByRole('button',{name:'Generate practice',exact:true}).click()
 const dialog=page.getByRole('dialog',{name:'Sample advanced practice',exact:true})
 await expect(dialog.getByRole('button',{name:'Save practice attempt'})).toBeVisible()
 await page.reload({waitUntil:'domcontentloaded',timeout:20000})
 await expect(dialog).toBeVisible()
 expect(fixture.commands.filter(c=>c.operation==='customize')).toHaveLength(1)
 await expect(dialog.locator('.academic-question')).toHaveCount(4)
 await shot('04-practice-questions')
 for(let i=0;i<4;i++)await dialog.locator(`input[name="practice-${i}"]`).nth(i === 1 ? 1 : 0).check()
 await dialog.getByRole('button',{name:'Save practice attempt'}).click()
 await expect(dialog.getByText('Practice score 3/4')).toBeVisible()
 await expect(dialog.getByRole('heading',{name:'Areas to improve',exact:true})).toBeVisible()
 await expect(dialog.getByText('Answer key · True').first()).toBeVisible()
 await shot('23-practice-feedback')
 await dialog.getByRole('button',{name:'View source for question 1'}).click()
 const reference=page.getByRole('dialog',{name:'Teaching material reference'})
 await expect(reference.locator('mark')).toHaveText('A variable stores a value.')
 await expect(reference.getByText('Section 1 · Variables')).toBeVisible()
 await expect(reference.getByRole('link',{name:'Open teaching material'})).toHaveAttribute('href',new RegExp(material.id))
 await shot('26-practice-reference')
 await page.reload({waitUntil:'domcontentloaded',timeout:20000})
 await expect(reference).toBeVisible()
 await reference.getByRole('button',{name:'Close reference'}).click()
 await expect(dialog.getByText('Practice score 3/4')).toBeVisible()
 expect(fixture.commands.filter(c=>c.operation==='submit')).toHaveLength(1)
 await dialog.getByRole('button',{name:'Regenerate and retry'}).click()
 const variant=dialog
 await expect(variant.getByRole('button',{name:'Save practice attempt'})).toBeVisible()
 for(let i=0;i<4;i++)await variant.locator(`input[name="practice-${i}"]`).first().check()
 await variant.getByRole('button',{name:'Save practice attempt'}).click()
 await expect(variant.getByText('Practice score 4/4')).toBeVisible()
 await variant.getByRole('button',{name:'Session overview'}).click()
 await expect(variant.getByText('Practice 1: 3/4',{exact:true})).toBeVisible()
 await expect(variant.getByText('Practice 2: 4/4',{exact:true})).toBeVisible()
 await expect(variant.getByRole('img',{name:/Session progress. Scores by attempt: 75%, 100%/})).toBeVisible()
 await shot('05-practice-improvement')
 await variant.getByRole('button',{name:'Close practice'}).click()
 await expect(page.getByRole('img',{name:/Course practice progress. Scores by attempt: 75%, 100%/})).toBeVisible()
 await expect(page.getByRole('heading',{name:'Related Stream assessments'})).toBeVisible()
 await expect(page.getByText('Upcoming variables check',{exact:true})).toBeVisible()
 await shot('27-practice-course-progress')
 await page.getByRole('heading',{name:'Related Stream assessments'}).scrollIntoViewIfNeeded()
 await shot('29-practice-recommendations')
 await page.getByRole('button',{name:'Open session Sample advanced practice'}).click()
 await expect(variant.getByRole('heading',{name:'Session attempts'})).toBeVisible()
 expect(fixture.sets[0].session_id).toBe(fixture.sets[1].session_id)
 expect(fixture.commands.find(c=>c.operation==='customize').context).toEqual({format:'true_false',itemCount:4,materials:[{publication:material.id,version:material.source_version}]})
 expect(fixture.commands.find(c=>c.operation==='regenerate').set).toBe(fixture.sets[0].id)
 expect(fixture.attempts.length).toBe(2)
 await variant.getByRole('button',{name:'Close practice'}).click()
 await page.getByRole('button',{name:'Close course practice'}).click()
 await page.getByRole('button',{name:/^Open practice for IT 203/}).click()
 await expect(page.getByText('Complete a practice attempt to establish your baseline.')).toBeVisible()
 await expect(page.getByRole('button',{name:'Open session Sample advanced practice'})).toHaveCount(0)
}

export async function seededPracticeScene(page:Page,shot:((name:string)=>Promise<void>)=async()=>{}){
 const fixture=await studentLearningUI(page)
 const material=fixture.store.records.publications[0]
 const assessment=fixture.store.records.publications[1]
 const id='61d495ce-9249-48ec-beac-5cd7a41daf02'
 const title='Sample practice · '+assessment.title
 const reference={publication:material.id,version:material.source_version,title:material.title,section:'Section 1 · Variables',quote:'A variable stores a value.'}
 const examples=[
  {text:'A [missing word] stores a value.',key:'variable',citation:reference},
  {text:'Use a [missing word] name.',key:'descriptive',citation:{...reference,quote:'Use a descriptive name.'}},
  {text:'Declare a variable for a [missing word] name.',key:'learner',citation:{...reference,section:'Section 2 · Practice',quote:'Declare a variable for a learner name.'}},
 ]
 const set={id,session_id:id,course_id:material.course_id,seeded_from_assessment:assessment.id,title,
  context:{format:'identification',itemCount:3,materials:[{...reference,week:material.week}]},
  questions:examples.map(item=>({text:'Restore the missing word: '+item.text,options:[]}))}
 fixture.sets.push(set)
 for(const [index,score] of [2,3].entries())fixture.attempts.push({id:'sample-practice-'+index,set_id:id,
  score,max_score:3,submitted_at:`2026-12-03T02:00:0${index}Z`,
  feedback:examples.map((item,number)=>({correct:index===1||number!==1,answer:index===0&&number===1?'Unsure':item.key,
   expected:[item.key],topic:'Variables',citation:item.citation}))})
 await page.goto('/#/assessment')
 const card=page.getByRole('button',{name:/^Open practice for IT 102/})
 await expect(card).toContainText('Sample session available')
 await expect(card).toContainText('No scored practice yet')
 await card.click()
 await expect(page.getByText('Complete your own practice attempt to establish your baseline.')).toBeVisible()
 await expect(page.getByRole('img',{name:/Sample course progress.*67%, 100%/})).toBeVisible()
 await shot('30-seeded-practice-course')
 await page.getByRole('button',{name:'Open session '+title}).click()
 const dialog=page.getByRole('dialog',{name:title,exact:true})
 await expect(dialog.getByText('Seeded sample',{exact:true})).toBeVisible()
 await expect(dialog.getByRole('img',{name:/Session progress.*67%, 100%/})).toBeVisible()
 await expect(dialog.getByRole('button',{name:'Regenerate and retry',exact:true})).toHaveCount(0)
 await shot('31-seeded-practice-session')
 await dialog.getByRole('button',{name:'Review result'}).first().click()
 await dialog.getByRole('button',{name:'View source for question 1',exact:true}).click()
 await page.reload()
 await expect(page.getByRole('dialog',{name:'Teaching material reference'}).locator('mark')).toHaveText(reference.quote)
 expect(fixture.commands.every(command=>command.operation==='list')).toBe(true)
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

/** SYS-029: a failed request keeps the choice, a slow one says so, and a reload opens the saved set without asking the provider again. */
export async function finishedQuizPracticeScene(page:Page,fixture:Awaited<ReturnType<typeof studentLearningUI>>,quiz:any,shot:((name:string)=>Promise<void>)=async()=>{}){
 const picker=page.getByRole('combobox',{name:'Finished quiz',exact:true}),generate=page.getByRole('button',{name:'Generate practice on the same topics',exact:true})
 const asked=()=>fixture.commands.filter(command=>command.operation==='generate')
 const message='The AI could not write a complete practice set this time. Nothing was saved. Try again.'
 let finish=()=>{}
 const waiting=new Promise<void>(resolve=>{finish=resolve})
 let failed=false
 await page.route('**/api/ai?action=practice',async route=>{
  if(route.request().postDataJSON().operation!=='generate')return route.fallback()
  if(!failed){failed=true;return route.fulfill({status:502,json:{error:{code:'PRACTICE_INVALID',message}}})}
  await waiting;return route.fallback()
 })
 await generate.click()
 await expect(page.getByRole('alert').filter({hasText:message})).toBeVisible()
 await expect(picker).toHaveValue(quiz.id);expect(fixture.sets).toHaveLength(0)
 await generate.click()
 await expect(page.getByRole('button',{name:/^Preparing practice/})).toBeDisabled()
 finish()
 const dialog=page.getByRole('dialog',{name:`Practice for ${quiz.title}`,exact:true}),save=dialog.getByRole('button',{name:'Save practice attempt',exact:true})
 await expect(save).toBeVisible()
 await expect(page.getByRole('alert').filter({hasText:message})).toHaveCount(0)
 expect(asked()).toEqual([{operation:'generate',source:'assessment',publication:quiz.id,version:quiz.source_version}])
 await page.reload({waitUntil:'domcontentloaded'})
 await expect(save).toBeVisible();await expect(dialog.locator('.academic-question')).toHaveCount(5)
 expect(asked()).toHaveLength(1)
 for(let i=0;i<5;i++)await dialog.locator(`input[name="practice-${i}"]`).nth(i===3?1:0).check()
 await save.click()
 await expect(dialog.getByText('Practice score 4/5')).toBeVisible()
 await expect(dialog.getByText('This choice follows the example in the reading.')).toHaveCount(5)
 await expect(dialog.getByRole('button',{name:/^View source for question/})).toHaveCount(5)
 await shot('38-finished-quiz-practice')
}
