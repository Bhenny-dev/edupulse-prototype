import {test} from './fixtures'
import {adjacentMeetingsScene,deanRecordScenes,timetableConflictScene} from './dean-records-scenes'
test('Dean instructor assignments and course delivery on a phone', async ({ page }) => { await deanRecordScenes(page, true) })
test('Program Coordinator instructor course loads on a phone', async ({ page }) => { await deanRecordScenes(page, true, 'associate_dean') })
test('Dean class meeting correction reports an overlap on a phone', async ({ page }) => timetableConflictScene(page, true))
test('adjacent teaching meetings appear in the phone agenda', async ({ page }) => adjacentMeetingsScene(page, true))
