import { test } from './fixtures'
import { classStreamScene, matchingResponseScene, studentAnnouncementScene } from './class-stream-scenes'
test('instructor class Stream on a phone', async ({ page }) => classStreamScene(page, true))
test('matching response and instructor marking on a phone', async ({ page }) => matchingResponseScene(page))
test('student Stream topic and progress on a phone', async ({ page }) => studentAnnouncementScene(page, true))
