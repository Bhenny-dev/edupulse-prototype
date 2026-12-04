import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(pathToFileURL(resolve('.data/CIT-Weeks-1-and-2-Demo-2026-2027.html')).href)
  const course = page.getByLabel('Course', { exact: true })
  const options = await course.locator('option').count()
  assert.ok(options > 0, 'Course selector is populated')
  let count = 0
  for (let index = 0; index < options; index++) {
    await course.selectOption({ index })
    for (const week of ['0', '1']) {
      await page.getByLabel('Week', { exact: true }).selectOption(week)
      assert.ok(await page.getByLabel('Class block').locator('option').count())
      const areas = page.locator('#content > section')
      assert.equal(await areas.nth(1).locator('details').count(), 3)
      assert.equal(await areas.nth(2).locator('details').count(), 2)
      const citations = await areas.nth(1).locator('a').evaluateAll(links => links.map(link => link.href))
      assert.ok(citations.every(link => /^file:.*\.pdf#page=\d+$/.test(link)))
      await page.getByRole('radio').first().check()
      await page.getByRole('button', { name: 'Check practice answer' }).click()
      assert.match(await page.getByRole('status').innerText(), /1\/1 · Correct/)
      count++
    }
  }
  await page.setViewportSize({ width: 390, height: 750 })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  assert.deepEqual(errors, [])
  console.log(count + ' course/week views verified; source links, practice scoring and phone width OK.')
} finally {
  await browser.close()
}
