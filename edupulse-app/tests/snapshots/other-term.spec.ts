import { test } from './fixtures'
import { instructorOtherTermScene, studentOtherTermScene } from './other-term-scenes'

test('instructor Home names the classes of the other semester', ({ page }) => instructorOtherTermScene(page, '60-other-semester.png'))
test('student Home names the classes of the other semester', ({ page }) => studentOtherTermScene(page, '36-other-semester.png'))
