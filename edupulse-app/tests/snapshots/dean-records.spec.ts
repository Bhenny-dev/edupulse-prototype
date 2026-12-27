import {test,expect} from './fixtures'
import {deanManagementUI} from '../dean-management-fixture'
import {adjacentMeetingsScene,deanRecordScenes,timetableConflictScene} from './dean-records-scenes'
test('Dean instructor course loads, assignment, course delivery and directories', async ({ page }) => { await deanRecordScenes(page) })
test('Program Coordinator instructor course loads', async ({ page }) => { await deanRecordScenes(page, false, 'associate_dean') })
test('Dean class meeting correction reports an overlapping class', async ({ page }) => timetableConflictScene(page))
test('adjacent teaching meetings fit on the same weekly timetable', async ({ page }) => adjacentMeetingsScene(page))

test('dense management calendar keeps readable meeting lanes', async ({page}) => {
  const {records}=await deanManagementUI(page)
  const source=records.institutional!.find(row=>row.kind==='loads'&&row.data.CourseCode==='IT 102')!
  Object.assign(source.data,{LoadType:'class',ScheduleDays:'M',ScheduleTime:'7:30 - 9:00',Room:'A310'})
  for(let i=1;i<=6;i++){
    const code=i<=3 ? `GE ${i}` : `QA ${100+i}`
    const instructor=`sample-${i}`,key=`course:${code}:${instructor}`
    const fields={...source.data,CourseCode:code,CourseTitle:'Sample course',InstructorID:instructor,InstructorName:`Sample Instructor ${i}`}
    records.institutional!.push(
      {kind:'loads',record_key:key,data:{...fields,LoadType:'course'}},
      {kind:'loads',record_key:`${code}|BSIT-1A|1st Semester|2026-2027`,data:{...fields,ParentLoadKey:key,Block:'BSIT-1A'}},
    )
  }
  await page.goto('/#/schedule?view=week&week=2026-11-30')
  const region=page.getByRole('region',{name:'Scrollable weekly calendar'})
  const monday=region.getByRole('list',{name:/^Monday/})
  await expect(monday.getByRole('button')).toHaveCount(7)
  const narrowest=await monday.getByRole('button').evaluateAll(items=>Math.min(...items.map(item=>item.getBoundingClientRect().width)))
  expect(narrowest).toBeGreaterThan(160)
  expect(await region.evaluate(el=>el.scrollWidth>el.clientWidth)).toBe(true)
  const mascot=page.getByRole('button',{name:'Open Pulse assistant',exact:true})
  await expect.poll(() => mascot.evaluate(element => Math.round(innerWidth-element.getBoundingClientRect().right))).toBe(24)
  const folder='../feature-documentation/system-manual/46-course-load-workspace'
  await page.screenshot({path:`${folder}/wide-week-calendar.png`,animations:'disabled'})
  await page.getByRole('combobox',{name:'Course type'}).selectOption('minor')
  await expect(monday.getByRole('button')).toHaveCount(3)
  await expect(monday.getByRole('button',{name:/^IT 102/})).toHaveCount(0)
  expect(await monday.getByRole('button').evaluateAll(items=>Math.min(...items.map(item=>item.getBoundingClientRect().width)))).toBeGreaterThan(160)
  await page.screenshot({path:`${folder}/filtered-ge-calendar.png`,animations:'disabled'})
})
