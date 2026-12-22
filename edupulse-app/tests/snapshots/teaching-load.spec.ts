import {test,expect} from './fixtures'
import {teachingLoadUI} from '../teaching-load-fixture'
import {buildXlsx,teachingLoadXlsx,xlsxMime} from '../xlsx-fixture'
import {historicalLoadsScene} from '../historical-loads-ui'
const folder='../feature-documentation/system-manual/47-teaching-load-documents'
test('Excel review uses the printed course code and lets staff keep ready rows',async({page})=>{
 const fixture=await teachingLoadUI(page,'associate_dean')
 fixture.records.institutional!.push({kind:'course_terms',record_key:'IT 102 A .|2026-2027|1st Semester',data:{CourseCode:'IT 102 A .',CourseTitle:'Legacy catalog row',AcademicYear:'2026-2027',Semester:'1st Semester'}})
 const buffer=Buffer.from(await buildXlsx([{name:'Faculty load',rows:[
  ['ALEX SAMPLE'],['SC_ID','Descriptive Title','Hour','Day','Room','Block','Units','Hours'],
  ['IT 102','Programming foundations','7:30 - 10:00','TTH','A310','BLOCK A-1',3,5],
  ['INSTRUCTOR 1'],['IT 102','Programming foundations','7:30 - 10:00','MW','A310','BLOCK B-1',3,5],
 ]}]))
 await page.goto('/#/dashboard')
 await page.locator('label.dean-upload',{hasText:'Upload course load'}).locator('input[type=file]').setInputFiles({name:'CIT-SCHEDULE-First-Semester-S.Y-2026-2027.xlsx',mimeType:xlsxMime,buffer})
 const review=page.getByRole('dialog',{name:'Review teaching loads',exact:true})
 await expect(review.getByRole('combobox',{name:'Course',exact:true}).first()).toHaveValue('IT 102')
 const keep=review.getByRole('button',{name:'Keep only ready rows (1)',exact:true})
 await expect(keep).toBeVisible()
 await expect(review).toContainText('The workbook uses a placeholder for this instructor.')
 await review.locator('.load-import-needs').last().scrollIntoViewIfNeeded()
 await review.screenshot({path:`${folder}/06-excel-rows-needing-mapping.png`,animations:'disabled'})
 await keep.click()
 await expect(review.getByRole('checkbox',{name:/Select.*Faculty load.*5/})).not.toBeChecked()
 await review.getByRole('checkbox',{name:/I compared/}).check()
 await review.getByRole('button',{name:'Confirm selected loads'}).click()
 await expect(review).toContainText('Saved 1 selected load')
 expect(fixture.commands).toHaveLength(1)
 expect(fixture.commands[0].entries).toHaveLength(1)
 expect(fixture.commands[0].entries[0]).toMatchObject({course_code:'IT 102',block:'A',row:3})
})
test('Excel review keeps source columns, explicit mapping and term filters',async({page})=>{
 const fixture=await teachingLoadUI(page)
 await page.goto('/#/dashboard');await expect(page.locator('footer')).toHaveCount(0);await expect(page.locator('.page-header').getByLabel('Academic term',{exact:true})).toBeVisible()
 await page.locator('label.dean-upload',{hasText:'Upload course load'}).locator('input[type=file]').setInputFiles({name:'CIT-SCHEDULE-First-Semester-S.Y-2026-2027.xlsx',mimeType:xlsxMime,buffer:await teachingLoadXlsx()})
 const review=page.getByRole('dialog',{name:'Review teaching loads',exact:true})
 await expect(review).toBeVisible();await review.getByText('TTh',{exact:true}).first().click();await expect(review.getByRole('checkbox',{name:'Tuesday T',exact:true})).toBeChecked();await expect(review.getByRole('checkbox',{name:'Thursday Th',exact:true})).toBeChecked();await expect(review.getByRole('checkbox',{name:/Sunday/})).toHaveCount(0)
 await expect(review).toContainText('IT 102 A — Programming foundations')
 await expect(review.getByRole('button',{name:'Confirm selected loads'})).toBeDisabled()
 await review.getByRole('checkbox',{name:'Friday F',exact:true}).check()
 await expect(review.getByRole('checkbox',{name:'Saturday S',exact:true})).toBeDisabled()
 await review.getByRole('group',{name:'Choose up to three days',exact:true}).scrollIntoViewIfNeeded()
 await page.screenshot({path:`${folder}/01-extracted-load.png`,animations:'disabled'})
 await review.getByText('TThF',{exact:true}).click()
 await expect(review.getByLabel('Block section',{exact:true})).toHaveCount(0)
 await review.getByRole('checkbox',{name:/I compared/}).check()
 await expect(review.getByRole('button',{name:'Confirm selected loads'})).toBeEnabled()
 await page.screenshot({path:`${folder}/02-reviewed-mapping.png`,animations:'disabled'})
 await review.getByRole('button',{name:'Confirm selected loads'}).click()
 await expect(review).toContainText('Saved 1 selected load')
 await expect(review.getByRole('status').filter({hasText:'1 load saved.'})).toBeVisible()
 await review.screenshot({path:`${folder}/07-save-receipt.png`,animations:'disabled'})
 await review.getByRole('button',{name:'Close',exact:true}).click()
 await page.getByLabel('Academic term',{exact:true}).selectOption('2025-2026|2nd Semester')
 await page.reload();await expect(page.getByLabel('Academic term',{exact:true})).toHaveValue('2025-2026|2nd Semester')
 await page.screenshot({path:`${folder}/03-past-term.png`,animations:'disabled'})
 expect(fixture.commands).toHaveLength(1);expect(fixture.inference).toEqual([])
})

for(const role of ['dean','associate_dean'])test(`${role} historical staff qualifications and retained load rows`,async({page})=>{
 await historicalLoadsScene(page,role,async name=>{await page.screenshot({path:`${folder}/04-${role}-${name}.png`,animations:'disabled'})})
})


// Manual load metadata is a required part of the management form.
test('manual course load fields',async({page})=>{
 const{deanManagementUI}=await import('../dean-management-fixture');await deanManagementUI(page);await page.goto('/#/records');await page.getByRole('row').filter({has:page.getByRole('cell',{name:'IT 401',exact:true})}).first().getByRole('button',{name:/Course actions for IT 401/}).click();await page.getByRole('menuitem',{name:'Add instructor',exact:true}).click();const form=page.getByRole('dialog',{name:'Load IT 401',exact:true});for(const name of ['Time','Day','Units','Lecture units','Lab units','Number of hours','Room','Program'])await expect(form.getByLabel(name,{exact:true})).toBeVisible()
})

// Schedules are available on the dedicated Schedule page.
test('course loading table keeps schedule off the grid',async({page})=>{
 const {deanManagementUI}=await import('../dean-management-fixture');await deanManagementUI(page);await page.goto('/#/records')
 const table=page.getByRole('region',{name:'Course catalog and instructor loads',exact:true});await expect(table.getByRole('columnheader',{name:'Status',exact:true})).toHaveCount(0);await expect(table.getByRole('columnheader',{name:'Schedule',exact:true})).toHaveCount(0);await expect(table.locator('details')).toHaveCount(0)
})
