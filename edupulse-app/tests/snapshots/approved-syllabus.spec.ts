import { test } from './fixtures'
import { intakeScene, layoutReviewScene, builderSourceScene } from './approved-syllabus-scenes'
test('approved syllabus: assigned course intake and review', async ({ page }) => intakeScene(page))
test('approved syllabus: scaled files and missing-week review', async ({ page }) => layoutReviewScene(page))
test('approved syllabus: imported builder identity', async ({ page }) => builderSourceScene(page))
