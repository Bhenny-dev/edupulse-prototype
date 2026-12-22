import {expect,type Page} from '@playwright/test'
import {systemSearchUI} from '../system-search-fixture'

export async function originalCitedPdfScene(page:Page,mobile=false){
  await systemSearchUI(page)
  await page.goto('/#/dashboard')
  await page.getByRole('button',{name:'Open Pulse assistant'}).click()
  const panel=page.getByRole('dialog',{name:'Pulse',exact:true})
  await panel.getByRole('textbox',{name:'Ask Pulse',exact:true}).fill('How does the orbital tracker calibrate its antenna?')
  await panel.getByRole('button',{name:'Send',exact:true}).click()
  await panel.getByRole('button',{name:'Open source 1',exact:true}).first().click()
  const reader=page.getByRole('dialog',{name:'System source reference',exact:true})
  await expect(reader).toHaveClass(/page-modal-fullscreen/)
  await expect(reader.getByRole('button',{name:'Download original',exact:true})).toBeVisible()
  await expect(reader.getByText('Highlighted on page 3')).toBeVisible()
  await expect(reader.locator('[data-page="3"] .cited-pdf-mark').first()).toBeInViewport()
  await expect(page.locator('.connected-pulse')).toBeHidden()
  const box=await reader.boundingBox(),viewport=page.viewportSize()
  expect(box&&viewport&&Math.abs(box.x)<1&&Math.abs(box.y)<1&&Math.abs(box.width-viewport.width)<2&&Math.abs(box.height-viewport.height)<2).toBe(true)
  await page.evaluate(async()=>{await Promise.race([document.fonts.ready,new Promise(resolve=>setTimeout(resolve,5000))])})
  const target=mobile?'../feature-documentation/system-manual/24-system-first-search/16-mobile-original-cited-pdf.png':'../feature-documentation/system-manual/24-system-first-search/15-original-cited-pdf.png'
  await page.screenshot({path:target,animations:'disabled',style:'.app-topbar{position:static !important}'})
}
