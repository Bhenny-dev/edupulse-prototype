import { test } from './fixtures'
import { approvedSyllabusScene, explanationScene, instructorRegistrarScene, registrarScene } from './pulse-official-documents-scenes'

test('Pulse registrar class list card, block matches and reload', async ({ page }) => registrarScene(page))
test('Pulse registrar class list registration for an instructor', async ({ page }) => instructorRegistrarScene(page))
test('Pulse approved syllabus card and extracted review', async ({ page }) => approvedSyllabusScene(page))
test('Pulse proposes only a longer assessment explanation', async ({ page }) => explanationScene(page))
