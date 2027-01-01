import { test } from './fixtures'
import { classCommandScene } from './pulse-class-commands-scenes'

test('Pulse class commands: a card for delivering and for an announcement', async ({ page }) => classCommandScene(page, false))
