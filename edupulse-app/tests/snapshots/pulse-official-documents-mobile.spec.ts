import { test } from './fixtures'
import { approvedSyllabusScene, explanationScene, instructorRegistrarScene, registrarScene } from './pulse-official-documents-scenes'

test('Pulse registrar class list card, block matches and reload on a phone', async ({ page }) => registrarScene(page, 'mobile-'))
test('Pulse registrar class list registration for an instructor on a phone', async ({ page }) => instructorRegistrarScene(page, 'mobile-'))
test('Pulse approved syllabus card and extracted review on a phone', async ({ page }) => approvedSyllabusScene(page, 'mobile-'))
test('Pulse proposes only a longer assessment explanation on a phone', async ({ page }) => explanationScene(page, 'mobile-'))
