import {test,expect} from './fixtures'
import {deanManagementUI} from '../dean-management-fixture'
test('instructor teaching detail stays empty without assigned loads, including on reload',async({page})=>{
 const fixture=await deanManagementUI(page)
 fixture.records.institutional=fixture.records.institutional!.filter(r=>r.kind!=='loads')
 await page.goto('/#/instructors')
 await page.getByRole('link',{name:'View instructor Alex Sample Instructor',exact:true}).click()
 await expect(page).toHaveURL(/dashboard\?.*instructor=teacher-a/)
 const instructor=page.getByRole('article',{name:'Alex Sample Instructor',exact:true})
 await expect(instructor).toContainText('0 course loads')
 await expect(instructor).toContainText('No courses assigned for this term.')
 await page.screenshot({path:'../feature-documentation/system-manual/46-course-load-workspace/empty-instructor-loads.png',animations:'disabled'})
 await page.reload();await expect(instructor).toBeVisible()
 await expect(instructor).toContainText('No courses assigned for this term.')
 expect(fixture.commands).toHaveLength(0)
})
