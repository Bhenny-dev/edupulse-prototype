import { test } from './fixtures'
import { classChangeScene, classCommandScene } from './pulse-class-commands-scenes'

test('Pulse class commands: a card for delivering and for an announcement', async ({ page }) => classCommandScene(page, false))
test('Pulse class commands: a question changed from the chat', async ({ page }) => classChangeScene(page, false))
