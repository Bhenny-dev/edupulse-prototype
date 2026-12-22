import {test,expect} from './fixtures'
import {authoredWeeksUI} from '../authored-weeks-fixture'
const folder='../feature-documentation/system-manual/39-authored-weeks'

async function openPlan(page: Parameters<typeof authoredWeeksUI>[0]) {
 await page.goto('/#/dashboard?course=IT%20102&block=BSIT-1A&week=3')
 await page.getByRole('button',{name:'Manage teaching plan',exact:true}).click()
 const plan=page.getByRole('dialog',{name:'Manage teaching plan',exact:true})
 const week=plan.locator('[data-week="3"]')
 await week.locator('details.instructor-topic > summary').first().click()
 await expect(week.locator('.instructor-sequence-item')).toHaveCount(3)
 await expect(week.locator('.instructor-sequence-item .badge')).toHaveText(['Teaching material','Teaching material','Assessment'])
 return {plan,week}
}

test('authored Java packs remain drafts and disclose direct authoring and instructor marking',async({page})=>{
 const f=await authoredWeeksUI(page)
 const {plan,week}=await openPlan(page)
 await page.screenshot({path:`${folder}/01-weekly-drafts.png`,animations:'disabled'})
 await week.locator('.instructor-sequence-item').filter({hasText:'Teaching material'}).first().getByRole('button',{name:'Open',exact:true}).click()
 await expect(page.getByText('Context and principle',{exact:true})).toBeVisible()
 await expect(page.locator('.doc-viewer-text').first()).toContainText('String')
 await page.evaluate(()=>window.scrollTo(0,0))
 await page.screenshot({path:`${folder}/02-java-lesson.png`,animations:'disabled'})
 await page.locator('.ai-draft-evidence').scrollIntoViewIfNeeded()
 await expect(page.getByText(/Authored directly in the coding session/)).toBeVisible()
 await page.screenshot({path:`${folder}/03-review-disclosure.png`,animations:'disabled'})
 await page.reload();await expect(page.locator('.doc-viewer-text').first()).toContainText('String')
 await page.getByRole('button',{name:'Close course content',exact:true}).click()
 await expect(plan).toBeVisible()
 await week.locator('.instructor-sequence-item').filter({hasText:'Assessment'}).last().getByRole('button',{name:'Open',exact:true}).click()
 await expect(page.getByText(/Open-book written assessment/)).toBeVisible()
 await page.evaluate(()=>window.scrollTo(0,0))
 await page.screenshot({path:`${folder}/04-written-assessment.png`,animations:'disabled'})
 expect(f.records.attempts).toHaveLength(0);expect(f.records.accesses).toHaveLength(0)
})

test('authored material fits a phone and retains its reader after reload',async({page})=>{
 await page.setViewportSize({width:390,height:844});await authoredWeeksUI(page)
 const {week}=await openPlan(page)
 await week.locator('.instructor-sequence-item').filter({hasText:'Teaching material'}).first().getByRole('button',{name:'Open',exact:true}).click()
 await expect(page.getByText('Context and principle',{exact:true})).toBeVisible()
 await page.evaluate(()=>window.scrollTo(0,0))
 await page.screenshot({path:`${folder}/05-phone-lesson.png`,animations:'disabled'})
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
 await page.reload();await expect(page.locator('.doc-viewer-text').first()).toContainText('String')
})
