import { test, expect } from './fixtures'
import { captureInvitation, classroomSupportUI, expectInvitationFocusReturn } from '../classroom-support-ui'
import { setAppearanceTheme } from '../appearance-ui'
const folder='../feature-documentation/system-manual/55-class-code-invitations'
for(const support of [false,true])test(`class code QR invitation ${support?'Admin support':'Instructor'}`,async({page})=>{
 await classroomSupportUI(page,support)
 await page.goto('/#/dashboard?course=IT%20201&tab=announcements')
 const card=page.getByRole('region',{name:'Class Code',exact:true})
 await expect(card).toContainText('P4Q8RST')
 await card.screenshot({path:`${folder}/${support?'admin':'instructor'}-card.png`,animations:'disabled'})
 await card.getByRole('button',{name:'Display the class code of block BSIT-2A',exact:true}).click()
 await captureInvitation(page, `${folder}/${support?'admin':'instructor'}-popover.png`)
 await expectInvitationFocusReturn(page)
})
test('dark class code and QR invitation',async({page})=>{
 await classroomSupportUI(page,true)
 await page.goto('/#/dashboard?course=IT%20201&tab=announcements')
 const card=page.getByRole('region',{name:'Class Code',exact:true})
 await expect(card).toContainText('P4Q8RST')
 await setAppearanceTheme(page,true)
 await expect(page.locator('html')).toHaveClass(/dark-mode/)
 await expect(page.getByText('Theme updated',{exact:true})).toHaveCount(0)
 await card.getByRole('button').click()
 await captureInvitation(page, `${folder}/dark-popover.png`)
 await expectInvitationFocusReturn(page)
})
