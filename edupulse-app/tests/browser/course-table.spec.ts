import {test,expect} from '@playwright/test'
import {deanManagementUI} from '../dean-management-fixture'
for(const role of ['dean','associate_dean'])test(`${role} manages courses through table rows without a course modal`,async({page},info)=>{
 await deanManagementUI(page,role);await page.goto('/#/records')
 if(role==='associate_dean'){
  await page.getByRole('navigation',{name:'Records views'}).getByRole('button',{name:'Courses',exact:true}).click()
  await expect(page.getByRole('heading',{name:'Course records',exact:true})).toBeVisible()
  await expect(page.getByRole('table').last()).toContainText('IT 102')
  await expect(page.getByRole('button',{name:'Add Course',exact:true})).toHaveCount(0)
  await expect(page.getByRole('button',{name:/Course actions for/})).toHaveCount(0)
  await page.screenshot({path:`.data/course-table-${role}-${info.project.name}.png`,fullPage:true})
  return
 }
 const table=page.getByRole('region',{name:'Course catalog and instructor loads',exact:true})
 await expect(table.getByRole('columnheader',{name:'Course title',exact:true})).toBeVisible();await expect(table.getByRole('columnheader',{name:'Status',exact:true})).toHaveCount(0)
 const row=table.getByRole('row').filter({has:page.getByRole('cell',{name:'IT 401',exact:true})}).first()
 await expect(row.getByRole('cell',{name:'Capstone project',exact:true})).toBeVisible()
 await expect(page.locator('.dean-course-card')).toHaveCount(0)
 await row.getByRole('button',{name:/Course actions for IT 401/}).click()
 await page.getByRole('menuitem',{name:'Add instructor',exact:true}).click()
 await expect(page.getByRole('dialog',{name:'Load IT 401',exact:true})).toBeVisible()
 await page.getByRole('button',{name:'Cancel',exact:true}).click()
 await expect(page.getByRole('dialog')).toHaveCount(0)
 await page.screenshot({path:`.data/course-table-${role}-${info.project.name}.png`,fullPage:true})
})
