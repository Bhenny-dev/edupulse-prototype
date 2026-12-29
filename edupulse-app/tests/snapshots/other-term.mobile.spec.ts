import { test } from './fixtures'
import { studentOtherTermScene } from './other-term-scenes'

test('student Home names the classes of the other semester on a phone', ({ page }) => studentOtherTermScene(page, '37-other-semester-phone.png'))
