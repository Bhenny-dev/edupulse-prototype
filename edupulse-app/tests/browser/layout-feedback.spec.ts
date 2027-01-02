import {test,expect} from '@playwright/test'
import {academicUI} from '../academic-ui-fixture'

test('page navigation has one tab set and Pulse launcher is avatar only',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Instructor',exact:true}).click()
 for(const route of ['/syllabus','/courseware','/student-monitoring','/performance']){await page.goto('/#'+route);await expect(page.locator('.app-sidebar')).toHaveCount(0);await expect(page.locator('#main-content')).toBeVisible()}
 const launcher=page.getByRole('button',{name:'Open Pulse assistant',exact:true});await expect(launcher).toHaveText('');expect(await launcher.evaluate(e=>getComputedStyle(e).backgroundColor)).toBe('rgba(0, 0, 0, 0)')
})
test('syllabus dialog and assistant share space and Escape preserves the assistant',async({page,request},info)=>{
 const {DEFAULT_SYLLABI}=await import(new URL('../../src/data/mockData.js',import.meta.url).href);let current=await(await request.get('/api/ai?action=workspace')).json()
 // Earlier specs share this workspace. Their syllabi must be suspended in a saved update before they can be replaced.
 if(current.data?.syllabi.some((item:{suspended?:boolean})=>!item.suspended)){
  const retired=await request.put('/api/ai?action=workspace',{data:{revision:current.revision,data:{...current.data,syllabi:current.data.syllabi.map((item:object)=>({...item,suspended:true,status:'archived'}))}}})
  expect(retired.status()).toBe(200);current=await retired.json()
 }
 const seeded=await request.put('/api/ai?action=workspace',{data:{revision:current.revision,data:{syllabi:[{...DEFAULT_SYLLABI[0],status:'drafted',sample:false}],content:{},registrations:[]}}});expect(seeded.status()).toBe(200)
 await page.goto('/');await page.getByRole('button',{name:'Instructor',exact:true}).click();await page.goto('/#/syllabus?tab=mine')
 await page.getByTitle('View Syllabus',{exact:true}).first().click();const modal=page.locator('[data-dialog="syllabus-view"]');await expect(modal).toBeVisible();const pdf=page.waitForEvent('download');await modal.getByRole('button',{name:'Download PDF',exact:true}).click();expect((await pdf).suggestedFilename()).toMatch(/\.pdf$/)
 await page.getByRole('button',{name:'Open Pulse assistant',exact:true}).click();const panel=page.getByRole('dialog',{name:'Pulse',exact:true});await expect(panel).toBeVisible();expect(await modal.getAttribute('data-pulse-zone')).toBe('syllabus-builder');expect(await modal.locator('.modal-actions').evaluate(el=>getComputedStyle(el).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)');if(info.project.name==='mobile')expect((await panel.locator('.connected-pulse-feed').boundingBox())!.height).toBeGreaterThan(60)
 await expect.poll(async()=>{const a=(await modal.boundingBox())!,b=(await panel.boundingBox())!;return info.project.name==='desktop'?a.x+a.width<=b.x:a.y+a.height<=b.y}).toBe(true)
 await panel.getByRole('button', { name: 'Pulse options', exact: true }).click(); await panel.getByRole('button',{name:'Open workspace buddies',exact:true}).click();const office=page.getByRole('dialog',{name:'Meet your crew.',exact:true});await expect(office).toBeVisible();await page.keyboard.press('Tab');await expect(office.locator(':focus')).toHaveCount(1);await page.keyboard.press('Escape');await expect(office).toHaveCount(0);await expect(modal).toBeVisible()
 await modal.getByRole('button',{name:'Close',exact:true}).focus();await page.keyboard.press('Tab');await expect(panel.getByRole('button').first()).toBeFocused();await page.keyboard.press('Shift+Tab');await expect(modal.getByRole('button',{name:'Close',exact:true})).toBeFocused();await modal.locator('.modal-close').focus();await page.keyboard.press('?');await expect(page.getByRole('dialog',{name:'Keyboard shortcuts',exact:true})).toHaveCount(0);await expect(modal).toBeVisible();await page.keyboard.press('Escape');await expect(modal).toHaveCount(0);await expect(panel).toBeVisible()
})
test('academic records show skeletons and respect reduced motion',async({page})=>{
 let release!:()=>void;const hold=new Promise<void>(r=>release=r);await academicUI(page,async()=>{await hold;return {json:{courses:[],publications:[],enrollments:[],attempts:[],accesses:[]}}})
 await page.goto('/#/dashboard');const loading=page.getByRole('region',{name:'Loading academic records'});await expect(loading).toBeVisible();await expect(loading.locator('.skeleton-line').first()).toBeVisible();await expect(page.getByRole('button',{name:'Export',exact:true})).toHaveCount(0);for(const button of await page.locator('.academic-actions > button').all())expect(await button.evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true)
 await page.emulateMedia({reducedMotion:'reduce'});expect(await loading.locator('.skeleton-line').first().evaluate(e=>getComputedStyle(e).animationName)).toBe('none');release();await expect(loading).toHaveCount(0);await expect(page.getByRole('heading',{name:'Home',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Export',exact:true})).toHaveCount(0)
})

test('student Home reports a connection error before showing an empty class list and retry succeeds',async({page})=>{
 let retry=false;await academicUI(page,async()=>!retry?{status:503,json:{error:{code:'UNAVAILABLE',message:'Records are temporarily unavailable.'}}}:{json:{courses:[],publications:[],enrollments:[],attempts:[],accesses:[]}},'student')
 await page.goto('/#/dashboard');await expect(page.getByRole('alert').filter({hasText:'Records are temporarily unavailable.'})).toBeVisible();await expect(page.getByText('Loading your classes...', {exact:true})).toHaveCount(0);await expect(page.getByRole('heading',{name:'No classes in this term'})).toHaveCount(0);retry=true;await page.getByRole('button',{name:'Retry loading classes',exact:true}).click();await expect(page.getByRole('heading',{name:'No classes in this term'})).toBeVisible()
})

test('unique Home and Assessments destinations remain in primary navigation',async({page},info)=>{
 test.setTimeout(90000) // Three sign-ins share this budget, each after two landing-page loads that now play the opening (it plays on every load at the top).
 for(const [persona,name,path] of [['Student','Practice Assessments','assessment'],['Dean','Home','dashboard'],['Assoc. Dean','Home','dashboard']]){
  await page.goto('/');await page.getByRole('button',{name:persona,exact:true}).click();await expect(page).toHaveURL(/#\/dashboard/);await expect(page.getByRole('heading',{name:'Home',exact:true})).toBeVisible();if(info.project.name==='mobile')await page.getByRole('button',{name:'Open menu',exact:true}).click();await page.getByRole('link',{name,exact:true}).click();await expect(page).toHaveURL(new RegExp('#/'+path));await expect(page.locator('.app-sidebar')).toHaveCount(0)
  if(persona!=='Student'){await page.goto('/#/monitor');await expect(page.getByRole('heading',{name:'Course delivery progress'})).toBeVisible();await expect(page).toHaveURL(/#\/syllabi-delivery/)}
  await page.evaluate(()=>{localStorage.removeItem('edupulse_user')});await page.goto('/');await page.reload()
 }
})

test('a button stays under a pointer that rests on its lower edge', async ({ page }) => {
  await academicUI(page, async () => ({ json: { courses: [], publications: [], enrollments: [], attempts: [], accesses: [] } }))
  await page.goto('/#/dashboard')
  // One plain button, placed by the test so that nothing else on a page can move it.
  await page.evaluate(() => { const button = document.createElement('button'); button.className = 'btn btn-secondary'; button.id = 'edge'; button.textContent = 'Cancel'; button.style.cssText = 'position:fixed;left:40px;top:200px;z-index:99999'; document.body.append(button) })
  const button = page.locator('#edge'), box = (await button.boundingBox())!
  const held: boolean[] = []
  for (let step = 0; step < 24; step++) {
    await page.mouse.move(box.x + box.width / 2 + step % 2, box.y + box.height - 1)
    await page.waitForTimeout(60)
    held.push(await button.evaluate(element => element.matches(':hover')))
  }
  expect(held).toEqual(held.map(() => true))
})

test('the breadcrumb starts at the page column, and dark mode keeps secondary buttons and tints quiet', async ({ page }, info) => {
  await academicUI(page, async () => ({ json: { courses: [], publications: [], enrollments: [], attempts: [], accesses: [] } }))
  if (info.project.name === 'desktop') await page.setViewportSize({ width: 1600, height: 900 })
  for (const [route, heading] of [['/syllabus', 'Syllabus'], ['/schedule', 'Schedule'], ['/settings', 'Settings']]) {
    await page.goto('/#' + route)
    const title = page.getByRole('heading', { name: heading, exact: true, level: 1 }), home = page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Home', exact: true })
    await expect(title).toBeVisible()
    await expect.poll(async () => Math.abs((await title.boundingBox())!.x - (await home.boundingBox())!.x), { message: route }).toBeLessThanOrEqual(1)
  }
  // Luminance of a resolved colour token or computed colour, from 0 (black) to 1 (white).
  const colours = await page.evaluate(() => {
    document.documentElement.classList.add('dark-mode')
    const button = document.createElement('button'), tint = document.createElement('div'), stronger = document.createElement('div')
    button.className = 'btn btn-secondary'; button.style.transition = 'none'; tint.style.background = 'var(--sky-50)'; stronger.style.background = 'var(--sky-100)'
    document.body.append(button, tint, stronger)
    const light = (value: string) => { const [r, g, b] = value.match(/[\d.]+/g)!.map(part => { const c = Number(part) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
    return { border: light(getComputedStyle(button).borderTopColor), text: light(getComputedStyle(button).color), tint: light(getComputedStyle(tint).backgroundColor), stronger: light(getComputedStyle(stronger).backgroundColor) }
  })
  expect(colours.border).toBeLessThan(colours.text)
  expect(colours.tint).toBeLessThan(colours.stronger)
})
