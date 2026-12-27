import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Instructor', exact: true }).click()
  await page.goto('/#/syllabus?tab=builder')
})

test('mascot follows the cursor, distinguishes a click from dragging, and focuses the dropped component', async ({ page }) => {
  const mascot = page.getByRole('button', { name: 'Open Pulse assistant' })
  await page.mouse.move(5, 200)
  await expect.poll(() => page.locator('.pulse-character').evaluate(el => (el as HTMLElement).style.getPropertyValue('--look-x'))).not.toBe('0px')
  const firstLook = await page.locator('.pulse-character').evaluate(el => (el as HTMLElement).style.getPropertyValue('--look-y'))
  await page.mouse.move(200, 10)
  await expect.poll(() => page.locator('.pulse-character').evaluate(el => (el as HTMLElement).style.getPropertyValue('--look-y'))).not.toBe(firstLook)
  await mascot.click()
  await expect(page.getByRole('dialog', { name: 'Pulse', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Close Pulse', exact: true }).click()
  const control = page.getByRole('combobox', { name: 'Course', exact: true })
  await control.scrollIntoViewIfNeeded()
  const a = (await mascot.boundingBox())!, b = (await control.boundingBox())!
  await page.mouse.move(a.x + 30, a.y + 30); await page.mouse.down()
  await page.mouse.move(b.x + 30, b.y + 15, { steps: 15 }); await page.mouse.up()
  await expect(page.getByText('What would you like help with?', { exact: true })).toBeVisible()
  await expect(page.locator('.pulse-focus-heading')).toContainText('Course')
  await expect(page.locator('.pulse-spotlight')).toBeVisible()
  await expect(page.locator('.pulse-focus-heading')).toContainText('Course')
  await expect(page.getByRole('combobox', { name: 'Course', exact: true })).toHaveValue('')
  if (test.info().project.name === 'desktop') {
    await expect(page.locator('[data-pulse-ui="mascot"]')).toBeHidden()
    const main=(await page.locator('#main-content').boundingBox())!, panel=(await page.locator('[data-pulse-ui="panel"]').boundingBox())!
    expect(main.x+main.width).toBeLessThanOrEqual(panel.x)
  }
  await page.getByRole('button', { name: 'Exit focused help', exact: true }).click()
  await expect(page.locator('.pulse-spotlight')).toHaveCount(0)
})

test('guiding a whole page keeps the panel clear of the perched mascot', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'The panel is a bottom sheet on narrow screens.')
  await page.getByRole('button', { name: 'Open Pulse assistant' }).click()
  await page.getByRole('button', { name: 'Pulse options', exact: true }).click(); await page.getByRole('button', { name: 'Guide this page', exact: true }).click()
  await expect(page.locator('.pulse-focus-heading')).toBeVisible()
  await expect(page.locator('[data-pulse-ui="mascot"]')).toBeHidden()
  const main=(await page.locator('#main-content').boundingBox())!, panel=(await page.locator('[data-pulse-ui="panel"]').boundingBox())!
  expect(main.x+main.width).toBeLessThanOrEqual(panel.x)
})

test('section tour reads visible controls and waits for input', async ({ page }) => {
  const mascot = page.getByRole('button', { name: 'Open Pulse assistant' })
  const heading = page.locator('[data-section="1"] h3')
  await heading.scrollIntoViewIfNeeded()
  // Scrolling can queue the dock's collision-avoidance pass. Let that layout
  // settle before reading the drag origin, especially in the mobile project.
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
  const from = (await mascot.boundingBox())!, to = (await heading.boundingBox())!
  const startX = from.x + from.width / 2, startY = from.y + from.height / 2
  const endX = to.x + 20, endY = to.y + 10
  if (test.info().project.name === 'mobile') {
    const client = await page.context().newCDPSession(page)
    const point = (x: number, y: number) => [{ x, y, id: 1 }]
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(startX, startY) })
    for (let i = 1; i <= 10; i++) {
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(startX + (endX - startX) * i / 10, startY + (endY - startY) * i / 10) })
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await client.detach()
  } else {
    await page.mouse.move(startX, startY)
    await page.mouse.down()
    await page.mouse.move(endX, endY, { steps: 15 })
    await page.mouse.up()
  }
  await expect(page.locator('.pulse-focus-heading')).toContainText('Course Information')
  await page.getByRole('button', { name: 'Pulse options', exact: true }).click(); await page.getByRole('button', { name: 'Guide selected component', exact: true }).click()
  await page.getByRole('button', { name: 'Walk me through Course Information', exact: true }).click()
  await expect(page.getByText(/Step 1 of \d+/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Next step' })).toBeDisabled()
  await page.getByRole('combobox', { name: 'Course', exact: true }).selectOption('IT 102')
  await page.getByRole('button', { name: 'Next step' }).click()
  await expect(page.getByText(/Step 2 of \d+/)).toBeVisible()
  // Course Title auto-fills from the selected course; the step must describe its current state.
  await expect(page.locator('.pulse-step p').first()).toContainText('Filled')
  await expect(page.locator('.pulse-step strong')).not.toContainText('*')
})

test('keyboard walkthrough waits for real input and save, then completes', async ({ page }) => {
  test.setTimeout(60000)
  await page.getByRole('combobox', { name: 'Course', exact: true }).focus()
  await page.keyboard.press('Alt+p')
  await page.getByRole('button', { name: 'Pulse options', exact: true }).click(); await page.getByRole('button', { name: 'Guide selected component', exact: true }).click()
  await page.getByRole('button', { name: 'Build a new syllabus', exact: true }).click()
  await expect(page.getByText('Step 1 of 6 · Build a new syllabus')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Next step', exact: true })).toBeDisabled()
  await page.getByRole('combobox', { name: 'Course', exact: true }).selectOption('IT 102')
  await page.getByRole('button', { name: 'Next step', exact: true }).click()
  await page.getByRole('button', { name: 'Next step', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Next step', exact: true })).toBeDisabled()
  await page.getByPlaceholder('Learning outcome...', { exact: true }).first().fill('Explain bounded loops and demonstrate a stopping condition.')
  await page.getByPlaceholder('Contents...', { exact: true }).first().fill('Bounded loops')
  await page.getByRole('button', { name: 'Next step', exact: true }).click()
  await page.getByRole('button', { name: 'Next step', exact: true }).click()
  await page.getByRole('button', { name: 'Next step', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Finish walkthrough', exact: true })).toBeDisabled()
  await page.getByRole('button', { name: 'Save as Drafted', exact: true }).click()
  await page.getByRole('button', { name: 'Finish walkthrough', exact: true }).click()
  await expect(page.getByText('Task recorded. Walkthrough complete.', { exact: true })).toBeVisible()
  await expect(page.locator('.pulse-spotlight')).toHaveCount(0)
})

test('invalid drop returns to the dock and reduced motion disables cursor animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const mascot = page.getByRole('button', { name: 'Open Pulse assistant' })
  const a = (await mascot.boundingBox())!
  await page.mouse.move(a.x + 30, a.y + 30); await page.mouse.down(); await page.mouse.move(15, 10, { steps: 10 }); await page.mouse.up()
  await expect(page.getByRole('dialog', { name: 'Pulse', exact: true })).toHaveCount(0)
  await expect(mascot).not.toHaveAttribute('style', /left: \d/)
  expect(await page.locator('.pulse-pupils').evaluate(el => getComputedStyle(el).transform)).toBe('none')
  expect(await page.locator('.pulse-eye-blink').evaluate(el => getComputedStyle(el).animationName)).toBe('none')
})

test('the dock clears controls after layout changes and its launcher still opens Pulse', async ({ page }) => {
  const control = page.getByRole('textbox', { name: 'Search pages and settings', exact: true })
  await expect(control).toBeVisible()
  const box = (await control.boundingBox())!
  const x = box.x + box.width / 2, y = box.y + box.height / 2
  const mascot = page.getByRole('button', { name: 'Open Pulse assistant' })
  await mascot.evaluate((element, point) => {
    const dock = element as HTMLElement
    dock.style.left = `${point.x - dock.offsetWidth / 2}px`
    dock.style.top = `${point.y - dock.offsetHeight / 2}px`
    dock.style.right = 'auto'
    dock.style.bottom = 'auto'
  }, { x, y })
  await expect.poll(async () => {
    const [target, dock] = await Promise.all([control.boundingBox(), mascot.boundingBox()])
    return !target || !dock || target.x + target.width <= dock.x || target.x >= dock.x + dock.width || target.y + target.height <= dock.y || target.y >= dock.y + dock.height
  }).toBe(true)
  await control.click()
  await expect(control).toBeFocused()
  await expect.poll(() => mascot.evaluate(element => {
    const rect = element.getBoundingClientRect()
    return rect.left >= 0 && rect.top >= 0 && rect.right <= document.documentElement.clientWidth && rect.bottom <= document.documentElement.clientHeight
  })).toBe(true)
  if (test.info().project.name === 'mobile') await mascot.tap()
  else await mascot.click()
  await expect(page.getByRole('dialog', { name: 'Pulse', exact: true })).toBeVisible()
})

test('the dock returns to the bottom-right home slot after a collision clears', async ({ page }) => {
  const mobile = test.info().project.name === 'mobile'
  const home = mobile ? { right: 10, bottom: 12, size: 48 } : { right: 24, bottom: 20, size: 80 }
  const mascot = page.getByRole('button', { name: 'Open Pulse assistant' })
  const homeGaps = () => mascot.evaluate(element => {
    const rect = element.getBoundingClientRect()
    return { right: Math.round(document.documentElement.clientWidth - rect.right), bottom: Math.round(document.documentElement.clientHeight - rect.bottom), size: Math.round(rect.width) }
  })
  await expect.poll(homeGaps).toEqual(home)
  await page.evaluate(offset => {
    const button = document.createElement('button')
    button.id = 'pulse-placement-obstacle'
    button.textContent = 'Temporary bottom-right control'
    Object.assign(button.style, { position: 'fixed', right: `${offset.right}px`, bottom: `${offset.bottom}px`, width: `${offset.size + 10}px`, height: `${offset.size + 10}px`, zIndex: '1100' })
    document.body.appendChild(button)
  }, home)
  await expect.poll(() => page.evaluate(() => {
    const dock = document.querySelector('[data-pulse-ui="mascot"]')?.getBoundingClientRect()
    const obstacle = document.getElementById('pulse-placement-obstacle')?.getBoundingClientRect()
    return Boolean(dock && obstacle && (obstacle.right <= dock.left || obstacle.left >= dock.right || obstacle.bottom <= dock.top || obstacle.top >= dock.bottom))
  })).toBe(true)
  await page.evaluate(() => document.getElementById('pulse-placement-obstacle')?.remove())
  await expect.poll(homeGaps).toEqual(home)
  if (mobile) await mascot.tap()
  else await mascot.click()
  await expect(page.getByRole('dialog', { name: 'Pulse', exact: true })).toBeVisible()
})

test('touch drag opens focused guidance on a form control', async ({ page }) => {
  test.skip(test.info().project.name !== 'mobile')
  const control = page.getByRole('combobox', { name: 'Course', exact: true })
  await control.scrollIntoViewIfNeeded()
  const mascot = page.getByRole('button', { name: 'Open Pulse assistant' })
  const from = (await mascot.boundingBox())!, to = (await control.boundingBox())!
  const client = await page.context().newCDPSession(page)
  const point = (x: number, y: number) => [{ x, y, id: 1 }]
  const startX = from.x + 30, startY = from.y + 30, endX = to.x + 30, endY = to.y + 15
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(startX, startY) })
  for (let i = 1; i <= 10; i++) {
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(startX + (endX - startX) * i / 10, startY + (endY - startY) * i / 10) })
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect(page.locator('.pulse-focus-heading')).toContainText('Course')
  await expect(page.locator('.pulse-focus-heading')).toContainText('Course')
})

test('provider settings expose hosted connections and model discovery without local model controls', async ({ page }) => {
  await page.goto('/#/settings?tab=ai-provider')
  await expect(page.getByRole('heading', { name: 'Pulse AI connection', exact: true })).toBeVisible()
  await expect(page.getByLabel('On-device model')).toHaveCount(0)
  await expect(page.getByRole('option', { name: /Ollama|On this device/ })).toHaveCount(0)
  await page.getByLabel('AI provider', { exact: true }).selectOption('openai')
  await expect(page.getByLabel('Provider API key')).toHaveAttribute('type', 'password')
  await expect(page.getByRole('button', { name: 'Connect and synchronize', exact: true })).toBeDisabled()
  const catalog = await page.request.get('/api/ai?action=providers')
  expect(catalog.status()).toBe(200)
  expect(JSON.stringify(await catalog.json())).not.toContain('apiKey')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
})
