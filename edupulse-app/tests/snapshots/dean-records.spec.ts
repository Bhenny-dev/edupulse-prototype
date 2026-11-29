import {test} from './fixtures'
import {adjacentMeetingsScene,deanRecordScenes,timetableConflictScene} from './dean-records-scenes'
test('Dean instructor course loads, assignment, course delivery and directories', async ({ page }) => { await deanRecordScenes(page) })
test('Program Coordinator instructor course loads', async ({ page }) => { await deanRecordScenes(page, false, 'associate_dean') })
test('Dean class meeting correction reports an overlapping class', async ({ page }) => timetableConflictScene(page))
test('adjacent teaching meetings fit on the same weekly timetable', async ({ page }) => adjacentMeetingsScene(page))
