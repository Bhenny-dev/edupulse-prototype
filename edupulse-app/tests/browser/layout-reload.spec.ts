import {test,expect,type Page} from '@playwright/test'
import {adminReloadUI,ADMIN_ACTOR_ID,ADMIN_VIEW_KEY} from '../admin-reload-fixture'
import {workspaceViewKey} from '../../src/utils/workspaceViewState'

async function setup(page:Page){
 const fixture=await adminReloadUI(page,'instructor')
 await page.goto('/#/syllabus?tab=mine')
 await expect(page.getByRole('button',{name:'Account menu',exact:true})).toHaveAttribute('title',fixture.account.name)
 const key=workspaceViewKey(`support-${ADMIN_ACTOR_ID}-${fixture.account.id}`,'instructor')
 return {fixture,key}
}
async function savedOverlay(page:Page,key:string){
 return page.evaluate(key=>new Map<string,unknown>(JSON.parse(sessionStorage.getItem(key)||'{"entries":[]}').entries).get('layout-overlay'),key)
}

test('search field stays visible across reload while its query stays transient and Escape clears results',async({page})=>{
 const {fixture,key}=await setup(page)
 await page.keyboard.press('Control+k')
 const input=page.getByRole('textbox',{name:'Search pages and settings',exact:true})
 await expect(input).toBeFocused()
 await input.fill('private search text')
 await expect(page.getByRole('listbox',{name:'Search results',exact:true})).toBeVisible()
 await expect.poll(()=>savedOverlay(page,key)).toBeNull()
 expect(await page.evaluate(key=>sessionStorage.getItem(key),key)).not.toContain('private search text')
 fixture.calls.length=0
 await page.reload()
 await expect(input).toBeVisible();await expect(input).toHaveValue('');await expect(page.getByRole('listbox',{name:'Search results',exact:true})).toHaveCount(0)
 expect(new URL(page.url()).hash).toBe('#/syllabus?tab=mine')
 await expect(page.getByRole('button',{name:'Account menu',exact:true})).toHaveAttribute('title',fixture.account.name)
 expect(fixture.calls.filter(call=>['chat','operator','courseware'].includes(call.action))).toEqual([])
 await input.fill('settings')
 await expect(page.getByRole('listbox',{name:'Search results',exact:true})).toBeVisible()
 await page.keyboard.press('Escape')
 await expect(input).toBeVisible();await expect(input).toHaveValue('');await expect(input).not.toBeFocused()
 await expect(page.getByRole('listbox',{name:'Search results',exact:true})).toHaveCount(0)
 await expect.poll(()=>savedOverlay(page,key)).toBeNull()
 await page.reload();await expect(page.getByRole('button',{name:'Account menu',exact:true})).toHaveAttribute('title',fixture.account.name)
 await expect(input).toBeVisible();await expect(input).toHaveValue('')
})

test('language preference stays in Settings rather than the top bar',async({page})=>{
 const {key}=await setup(page)
 await page.goto('/#/settings?tab=appearance')
 const language=page.getByRole('combobox',{name:'Language',exact:true})
 await expect(language).toBeVisible()
 await language.selectOption('fil')
 await expect(language).toHaveValue('fil')
 await page.reload()
 await expect(language).toHaveValue('fil')
 await expect(page.locator('header.app-topbar button[title="Language"]')).toHaveCount(0)
 await expect.poll(()=>savedOverlay(page,key)).toBeNull()
})

async function menuClear(page:Page){
 await expect.poll(()=>page.evaluate(()=>{
  const links=[...document.querySelectorAll('nav[aria-label="Main navigation"] a')],tools=document.querySelector('.app-tools')
  return Math.round(links.at(-1)!.getBoundingClientRect().right-tools!.getBoundingClientRect().left)
 })).toBeLessThanOrEqual(0)
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
}
test('the search box and the role name give way before a menu name is covered, also for the System Admin',async({page},info)=>{
 test.skip(info.project.name!=='desktop','This checks desktop top-bar widths.')
 const label=page.getByRole('navigation',{name:'Main navigation'}).locator('.nav-label').last(),role=page.getByRole('button',{name:'Switch admin view',exact:true})
 await adminReloadUI(page,'associate_dean')
 for(const [path,name] of [['/#/settings','Admin · Program Coordinator'],['/?admin#/settings','Admin · System Admin']]){
  // The second visit drops the saved view, so the administrator's own menu is shown.
  if(path.includes('admin'))await page.evaluate(key=>sessionStorage.removeItem(key),ADMIN_VIEW_KEY)
  await page.goto(path);await expect(role).toContainText(name);let full=0
  for(const width of [1536,1366,1280,1200]){
   await page.setViewportSize({width,height:900});await expect(label).toHaveCSS('position','static');await menuClear(page)
   const shown=(await role.boundingBox())!.width,search=(await page.locator('.topbar-search').boundingBox())!.width;full||=shown
   // The role name is shortened only once the search box cannot give way any more.
   if(search>121)expect(shown,`${name} at ${width}`).toBeCloseTo(full,1);else expect(shown,`${name} at ${width}`).toBeGreaterThan(40)
  }
 }
})
test('main navigation keeps labels while the top bar has room and retracts them when it narrows',async({page},info)=>{
 test.skip(info.project.name!=='desktop','This checks desktop top-bar width changes.')
 await setup(page)
 const header=page.locator('header.app-topbar'),nav=page.getByRole('navigation',{name:'Main navigation'}),label=nav.locator('.nav-label').first()
 const noOverlap=()=>menuClear(page)
 await page.setViewportSize({width:1200,height:900})
 await expect(label).toHaveCSS('position','static')
 await expect(label).toBeVisible()
 await noOverlap()
 await page.getByRole('button',{name:'Open Pulse assistant',exact:true}).click()
 await expect(page.getByRole('dialog',{name:'Pulse',exact:true})).toBeVisible()
 await page.setViewportSize({width:1680,height:900})
 await expect.poll(()=>header.evaluate(element=>element.getBoundingClientRect().width)).toBeGreaterThan(1100)
 await expect(label).toHaveCSS('position','static')
 await noOverlap()
 await page.setViewportSize({width:1500,height:900})
 await expect.poll(()=>header.evaluate(element=>element.getBoundingClientRect().width)).toBeLessThan(1100)
 await expect(label).toHaveCSS('position','absolute')
 await expect(nav.getByRole('link',{name:'Home',exact:true})).toBeVisible()
 await noOverlap()
})

for(const overlay of ['account','notifications','roles'] as const)test(`header ${overlay} surface restores after verified account reload`,async({page})=>{
 const {key}=await setup(page)
 if(overlay==='account')await page.getByRole('button',{name:'Account menu',exact:true}).click()
 if(overlay==='notifications')await page.getByRole('button',{name:/^Notifications(?:,|$)/}).click()
 if(overlay==='roles'){
  await page.getByRole('button',{name:'Account menu',exact:true}).click()
  await page.getByRole('button',{name:'Switch view',exact:true}).click()
 }
 const surface=overlay==='account'?page.getByRole('link',{name:'Settings',exact:true}):overlay==='notifications'?page.getByRole('heading',{name:'Notifications',exact:true}):page.getByRole('heading',{name:'Switch View',exact:true})
 await expect(surface).toBeVisible();await expect.poll(()=>savedOverlay(page,key)).toBe(overlay)
 await page.reload();await expect(surface).toBeVisible()
 expect(new URL(page.url()).hash).toBe('#/syllabus?tab=mine')
 await page.keyboard.press('Escape');await expect(surface).toHaveCount(0)
 await expect.poll(()=>savedOverlay(page,key)).toBeNull()
})

test('mobile navigation reopens after reload and choosing a destination clears its saved surface',async({page},info)=>{
 test.skip(info.project.name!=='mobile','Mobile navigation is only visible at the phone breakpoint.')
 const {key}=await setup(page)
 await page.getByRole('button',{name:'Open menu',exact:true}).click()
 const close=page.getByRole('button',{name:'Close menu',exact:true})
 await expect(close).toBeVisible();await expect.poll(()=>savedOverlay(page,key)).toBe('mobile')
 await page.reload();await expect(close).toBeVisible()
 await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('link',{name:'Home',exact:true}).click()
 await expect(page).toHaveURL(/#\/dashboard$/)
 await expect(close).toHaveCount(0)
 await expect.poll(()=>savedOverlay(page,key)).toBeNull()
})
