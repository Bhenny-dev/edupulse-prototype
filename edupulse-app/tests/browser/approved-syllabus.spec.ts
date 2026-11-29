import { test, expect } from '@playwright/test'
import { createHash } from 'node:crypto'
import { approvedIntakeUI, approvedPdf, approvedDocx, approvedLines, openIntake, dropApprovedPdf } from '../approved-syllabus-fixture'
import {makePdf,makeRuledSyllabusPdf} from '../fixtures'
import { syllabusCard, syllabusExtraction } from '../pulse-official-documents-ui'

test('approved file starts an empty course through drop, preview, explicit selection and retained save',async({page})=>{
 const fixture=await approvedIntakeUI(page);await openIntake(page)
 await expect(page.getByText('1. Drafted',{exact:true})).toHaveCount(0)
 const upload=await dropApprovedPdf(page),use=page.getByRole('button',{name:'Save syllabus',exact:true})
 const outline=page.getByRole('region',{name:'Extracted approved course outline',exact:true})
 await expect(outline.getByRole('columnheader',{name:'Week',exact:true})).toBeVisible()
 const cell=(await outline.getByRole('cell',{name:'1',exact:true}).boundingBox())!,area=(await outline.boundingBox())!
 expect(cell.x).toBeGreaterThanOrEqual(area.x);expect(cell.y).toBeLessThan(area.y+area.height)
 await expect(use).toBeDisabled();expect(fixture.getWorkspace().syllabi).toEqual([])
 await page.getByRole('button',{name:'View syllabus',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Approved syllabus preview',exact:true})
 // The preview draws the uploaded file itself: the page has real ink on it and none of the extracted text is written into the dialog.
 const sheet=dialog.locator('.retained-page[data-drawn="true"]').first();await expect(sheet).toBeVisible()
 const ink=await sheet.locator('canvas').evaluate(element=>{const canvas=element as HTMLCanvasElement,data=canvas.getContext('2d')!.getImageData(0,0,canvas.width,canvas.height).data;let dark=0;for(let i=0;i<data.length;i+=4)if(data[i]!<128&&data[i+3]!>0)dark++;return dark})
 expect(ink).toBeGreaterThan(200)
 await expect(dialog.getByText('Network topology types')).toHaveCount(0);await expect(dialog.getByText('Weekly lab notes')).toHaveCount(0)
 const original=page.waitForEvent('download');await dialog.getByRole('button',{name:'Original approved file',exact:true}).click();expect((await original).suggestedFilename()).toBe(upload.name)
 await dialog.getByRole('button',{name:'Back',exact:true}).click();await expect(dialog).toHaveCount(0)
 const download=page.waitForEvent('download');await page.getByRole('button',{name:'Original file',exact:true}).click();expect((await download).suggestedFilename()).toBe(upload.name)
 await page.getByRole('checkbox').check();await use.click();await expect(page.getByText('IT 202 saved in My Syllabus.')).toBeVisible();await expect(page).toHaveURL(/syllabus/)
 const data=fixture.getWorkspace() as any,syllabus=data.syllabi[0]
 // No loaded IT 202 course: the approved copy is kept in My Syllabus and links to the class when the course is loaded.
 expect(data.syllabi).toHaveLength(1);expect(syllabus.status).toBe('approved_uploaded');expect(syllabus.approvedFile.approvalAttested).toBe(true)
 expect(syllabus.approvedFile.base64).toBe(upload.buffer.toString('base64'));expect(syllabus.approvedFile.sha256).toBe(createHash('sha256').update(upload.buffer).digest('hex'))
 expect(syllabus.courseOutline[0].contents).toEqual(['Network components','Network topology types']);expect(syllabus.courseOutline[0].activities).toBe('Guided discussion')
 expect(data.content).toEqual({});expect(data.registrations).toEqual([])
 await page.reload();await expect(page.locator(`[data-syllabus-id="${syllabus.id}"]`)).toContainText('IT 202')
})

test('file validation permits retry and a DOCX course outside the built-in catalog',async({page})=>{
 const fixture=await approvedIntakeUI(page);const input=await openIntake(page)
 for(const upload of [{name:'bad.txt',mimeType:'text/plain',buffer:Buffer.from('text')},{...approvedPdf(),buffer:Buffer.from('not a PDF')},{...approvedPdf(),buffer:Buffer.alloc(750001)}]){
  await input.setInputFiles(upload);await expect(page.getByRole('alert')).toBeVisible();await expect(page.getByRole('button',{name:'Save syllabus',exact:true})).toHaveCount(0)
 }
 const lines=approvedLines.map(line=>line.replace('IT 202','SPEC 901').replace('Fundamentals of Networking','Special Topics in Networks'))
 await input.setInputFiles(await approvedDocx(lines));await expect(page.getByRole('heading',{name:'SPEC 901 - Special Topics in Networks',exact:true})).toBeVisible()
 // A Word upload cannot be opened by the browser, so its own content is shown in a script-free frame.
 await page.getByRole('button',{name:'View syllabus',exact:true}).click()
 const word=page.getByRole('dialog',{name:'Approved syllabus preview',exact:true});await expect(word.locator('iframe.retained-word')).toHaveAttribute('sandbox','')
 await expect(word.frameLocator('iframe.retained-word').getByText('Course Title: Special Topics in Networks')).toBeVisible()
 await word.getByRole('button',{name:'Back',exact:true}).click()
 await page.getByRole('checkbox').check();await page.getByRole('button',{name:'Save syllabus',exact:true}).click()
 await expect.poll(()=>(fixture.getWorkspace().syllabi as any[]).length).toBe(1)
 expect((fixture.getWorkspace().syllabi as any[])[0].courseCode).toBe('SPEC 901')
})

test('save rejection keeps the preview, retries once and does not claim a course early',async({page})=>{
 const fixture=await approvedIntakeUI(page);let reject=true,puts=0
 await page.route('**/api/ai?action=workspace',async route=>{if(route.request().method()!=='PUT')return route.fallback();puts++;if(reject)return route.fulfill({status:503,json:{error:{code:'UNAVAILABLE',message:'Temporary test save failure'}}});return route.fallback()})
 const input=await openIntake(page);await input.setInputFiles(approvedPdf());await expect(page.getByRole('button',{name:'Save syllabus',exact:true})).toBeDisabled();await page.getByRole('checkbox').check()
 await page.getByRole('button',{name:'Save syllabus',exact:true}).click();await expect(page.getByRole('alert')).toContainText('Temporary test save failure');await expect(page).toHaveURL(/syllabus/);expect(fixture.getWorkspace().syllabi).toEqual([])
 reject=false;await page.getByRole('button',{name:'Save syllabus',exact:true}).click();await expect.poll(()=>(fixture.getWorkspace().syllabi as any[]).length).toBe(1);expect(puts).toBe(2)
})

test('missing identity or outline cannot be selected and students have no intake controls',async({page})=>{
 await approvedIntakeUI(page);const input=await openIntake(page)
 await input.setInputFiles(await approvedDocx(['Section 1: Course Information','Course Title: Unmapped course','Section 5: Course Outline','Week 1','ILOs: Explain networks.','Content: Networks']))
 await expect(page.getByRole('alert')).toContainText('Course Code and Course Title')
 await input.setInputFiles(await approvedDocx(approvedLines.slice(0,7)));await expect(page.getByRole('alert')).toContainText('No usable weekly')
})

test('students cannot upload or select an approved syllabus',async({page})=>{
 await approvedIntakeUI(page,'student');await page.goto('/#/dashboard');await expect(page.getByRole('heading',{name:'Home',exact:true})).toBeVisible();await expect(page.getByRole('link',{name:'Upload syllabi',exact:true})).toHaveCount(0)
 await page.goto('/#/syllabus?tab=mine&upload=approved');await expect(page).toHaveURL(/dashboard/)
})

test('Pulse hands each approved syllabus card its own file and reload never saves', async ({ page }) => {
 const fixture = await approvedIntakeUI(page)
 await syllabusExtraction(page)
 await page.goto('/#/courseware')
 const first = approvedPdf()
 await syllabusCard(page, first)
 const card = page.getByRole('region', { name: 'Approved syllabus', exact: true }).first()
 const second = { ...first, buffer: Buffer.from(makePdf([approvedLines.map(line => line.replace('Fundamentals of Networking', 'Other Networking Syllabus'))])) }
 await syllabusCard(page, second)
 await card.getByRole('button', { name: 'Review in the approved syllabus intake' }).click()
 await expect(page.getByRole('heading', { name: 'IT 202 - Fundamentals of Networking', exact: true })).toBeVisible()
 const save = page.getByRole('button', { name: 'Save syllabus', exact: true })
 await expect(save).toBeDisabled()
 expect(fixture.getWorkspace().syllabi).toEqual([])
 await page.reload()
 await expect(page).toHaveURL(/tab=mine&upload=approved/)
 expect(fixture.getWorkspace().syllabi).toEqual([])
 await page.getByLabel('Upload approved syllabus PDF or DOCX', { exact: true }).setInputFiles(first)
 await page.getByRole('checkbox').check()
 await save.click()
 await expect.poll(() => fixture.getWorkspace().syllabi).toMatchObject([{ courseCode: 'IT 202', courseTitle: 'Fundamentals of Networking' }])
})

test('a larger scaled PDF reaches the real review, and an unnumbered continuation stays flagged',async({page})=>{
 const fixture=await approvedIntakeUI(page),input=await openIntake(page)
 const buffer=Buffer.alloc(650000,32);makeRuledSyllabusPdf({transformed:true,wordRange:true,segmentedRules:true}).copy(buffer)
 await input.setInputFiles({name:'larger-approved.pdf',mimeType:'application/pdf',buffer})
 await expect(page.getByRole('heading',{name:'IT 102 - Computer Programming 1',exact:true})).toBeVisible()
 const outline=page.getByRole('region',{name:'Extracted approved course outline',exact:true})
 // Weeks 3 and 4 are one comprised section in the original, so they are one row labelled 3–4, not two copies.
 await expect(outline.locator('tbody tr')).toHaveCount(3);await expect(outline).toContainText('Nested conditions');await expect(outline.getByRole('cell',{name:'3–4',exact:true})).toBeVisible()
 expect(fixture.getWorkspace().syllabi).toEqual([])
 await input.setInputFiles({name:'missing-week.pdf',mimeType:'application/pdf',buffer:makeRuledSyllabusPdf({transformed:true,segmentedRules:true,missingWeek:true})})
 await expect(outline.locator('tbody tr')).toHaveCount(2)
 await expect(page.getByText(/Unnumbered outline content.*II\. Decisions.*no week was inferred/)).toBeVisible()
 await expect(outline.locator('tbody tr').first()).not.toContainText('Decisions')
 expect(fixture.getWorkspace().syllabi).toEqual([])
})
