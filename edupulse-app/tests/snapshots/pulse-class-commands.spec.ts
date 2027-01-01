import { test } from './fixtures'
import { classChangeScene, classCommandScene, classSourceScene } from './pulse-class-commands-scenes'

test('Pulse class commands: a card for delivering and for an announcement', async ({ page }) => classCommandScene(page, false))
test('Pulse class commands: a question changed from the chat', async ({ page }) => classChangeScene(page, false))
test('Pulse class commands: where a question comes from', async ({ page }) => classSourceScene(page))
