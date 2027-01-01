import { test } from './fixtures'
import { classChangeScene, classCommandScene } from './pulse-class-commands-scenes'

test('Pulse class commands: a card for delivering on a phone', async ({ page }) => classCommandScene(page, true))
test('Pulse class commands: a question changed from the chat on a phone', async ({ page }) => classChangeScene(page, true))
