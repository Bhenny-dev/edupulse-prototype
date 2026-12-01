import {test,expect} from '@playwright/test'
import {deanManagementUI} from '../dean-management-fixture'

for(const role of ['dean','associate_dean'])test(`${role} uses Schedule outside the course loading table`,async({page})=>{
 const fixture=await deanManagementUI(page,role)
 const load=fixture.records.institutional!.find(row=>row.kind==='loads'&&row.data.CourseCode==='IT 102')!
 Object.assign(load.data,{LoadType:'class',ScheduleDays:'TTh',ScheduleTime:'7:30 - 10:00',Room:'A310'})
 await page.goto('/#/records')
 const table=page.getByRole('region',{name:'Course catalog and instructor loads',exact:true})
 await expect(table.getByRole('columnheader',{name:'Schedule',exact:true})).toHaveCount(0)
 await expect(table.getByRole('columnheader',{name:'Actions',exact:true})).toBeVisible()
 await page.goto('/#/schedule?view=week')
 const meeting=page.getByRole('button',{name:/^IT 102 block BSIT-1A, Tuesday .*room A310/})
 await expect(meeting).toBeVisible()
 expect((await meeting.boundingBox())!.width).toBeGreaterThan(160)
 await page.reload()
 await expect(meeting).toBeVisible()
 expect(fixture.commands).toHaveLength(0)
})
