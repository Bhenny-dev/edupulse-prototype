import { test, expect } from '@playwright/test'
import { instructorCourseUI } from '../instructor-course-fixture'
import { baselineUI } from '../baseline-fixture'

test.setTimeout(90_000)

const files = ['instructions.zip', 'examples.zip'].map(name => ({ name, mimeType: 'application/zip', buffer: Buffer.from(name) }))

test('instructor saves uploaded assessments with a submission bin and original files', async ({ page }) => {
  const fixture = await instructorCourseUI(page)
  const uploads: string[] = [], extractions: string[] = []
  await page.route('**/api/ai?action=extract', route => {
    extractions.push(route.request().url())
    return route.fulfill({ status: 500, json: {} })
  })
  await page.route('**/api/ai?action=teaching-files', route => {
    const { name, operation, path } = route.request().postDataJSON()
    if (operation === 'download') return route.fulfill({ json: { url: 'https://files.example.invalid/' + path.split('/').at(-1) } })
    uploads.push(name)
    return route.fulfill({ json: { bucket: 'edupulse-teaching-files', path: 'teacher/' + crypto.randomUUID() + '/' + name, token: 'fixture' } })
  })
  await page.route('**/storage/v1/object/upload/sign/**', route => route.fulfill({ json: { Key: 'fixture' } }))
  await page.goto('/#/courseware?course=' + fixture.syllabus.id + '&block=BSIT-1A&tab=stream')
  await page.route('https://files.example.invalid/**', route => route.fulfill({
    body: route.request().url().endsWith('.html') ? '<main>Original lesson</main>' : 'function trace(value) { return value + 1 }',
    contentType: 'text/plain',
  }))
  await page.getByRole('button', { name: /Open topic Variables and named values/ }).click()
  const topic = page.getByRole('dialog', { name: 'Variables and named values', exact: true })
  await topic.getByRole('button', { name: 'Assessments', exact: true }).click()
  await topic.getByLabel('Per teaching material').selectOption('lesson')
  const create = page.getByRole('dialog', { name: 'Add assessment', exact: true })
  await create.getByLabel('Add as', { exact: true }).selectOption('file')
  await expect(create.getByLabel('Include a submission bin')).toBeChecked()
  await create.getByLabel('Title', { exact: true }).fill('Final project')
  await create.getByLabel('Assessment instructions').fill('Attach the completed project.')
  await create.getByLabel('Assessment files', { exact: false }).setInputFiles([{ name: 'example.js', mimeType: 'text/javascript', buffer: Buffer.from('function trace(value) { return value + 1 }') }, files[0]])
  await create.getByRole('button', { name: 'Save assessment draft' }).click()
  const reader = page.getByRole('dialog', { name: 'Final project', exact: true })
  await expect(reader).toBeVisible()
  expect(uploads).toEqual(['example.js', files[0].name])
  expect(extractions).toEqual([])
  await expect(reader.getByRole('region', { name: 'Original file example.js' })).toContainText('function trace(value)')
  await expect(reader.getByRole('region', { name: 'Original file instructions.zip' })).toContainText('A preview is unavailable')
  const workspace = fixture.getWorkspace() as { content: Record<string, { content: { title: string; submissionBin?: boolean; afterMaterialId?: string; attachments?: { name: string }[] } }> }
  const draft = Object.values(workspace.content).find(item => item.content.title === 'Final project')
  expect(draft).toMatchObject({ type: 'assessment', status: 'draft', content: { fileAssessment: true, submissionBin: true, sections: [{ heading: 'Variables and named values', body: 'Attach the completed project.' }] } })
  expect(draft?.content).not.toHaveProperty('questions')
  expect(draft?.content.afterMaterialId).toBe('lesson')
  expect(draft?.content.attachments?.map(file => file.name)).toEqual(uploads)
  const privateComment = { id: crypto.randomUUID(), author: 'Synthetic learner', private: true, body: 'Please check the project.', postedAt: new Date().toISOString(), block: 'BSIT-1A' }
  const comments: (typeof privateComment & { replyTo?: string })[] = [privateComment]
  await page.route('**/api/ai?action=topic-work', route => {
    const input = route.request().postDataJSON()
    if (input.operation === 'read') return route.fulfill({ json: { bin: false, canComment: true, canSubmit: false, comments, submissions: [] } })
    expect(input).toMatchObject({ operation: 'comment', private: true, replyTo: privateComment.id })
    comments.push({ ...privateComment, id: input.id, author: 'Synthetic instructor', body: input.body, replyTo: input.replyTo })
    return route.fulfill({ json: { saved: true } })
  })
  await page.keyboard.press('Escape')
  await topic.getByRole('button', { name: 'Teaching materials', exact: true }).click()
  await topic.getByRole('button', { name: 'Open Variables lesson', exact: true }).click()
  const lesson = page.getByRole('dialog', { name: 'Variables lesson', exact: true })
  await lesson.getByText('Class and private comments', { exact: true }).click()
  const privateThread = lesson.getByRole('region', { name: 'Private comments', exact: true })
  await privateThread.getByRole('button', { name: 'Reply', exact: true }).click()
  await privateThread.getByLabel('Reply to Synthetic learner').fill('The introduction looks good.')
  await privateThread.getByRole('button', { name: 'Post comment' }).click()
  await expect(privateThread.getByText('The introduction looks good.', { exact: true })).toBeVisible()
  await lesson.getByRole('button', { name: 'Close delivered content', exact: true }).click()
  await topic.getByRole('button', { name: 'Assessments', exact: true }).click()
  await topic.getByRole('button', { name: 'Actions for Final project' }).click()
  await page.getByRole('menuitem', { name: 'Remove draft', exact: true }).click()
  const removal = page.getByRole('dialog', { name: 'Remove course draft', exact: true })
  await expect(removal).toContainText('Final project')
  await page.reload()
  await expect(removal).toBeVisible()
  expect(JSON.stringify(fixture.getWorkspace())).toContain('Final project')
  await removal.getByRole('button', { name: 'Remove draft', exact: true }).click()
  await expect(topic.getByRole('button', { name: 'Open Final project' })).toHaveCount(0)
  expect(JSON.stringify(fixture.getWorkspace())).not.toContain('Final project')
  await topic.getByRole('button', { name: 'Teaching materials', exact: true }).click()
  await topic.getByRole('button', { name: 'Add teaching material', exact: true }).click()
  await page.getByRole('dialog', {name:'Add teaching material',exact:true}).getByLabel('Add as', { exact: true }).selectOption('generate')
  const generation = page.getByRole('dialog', { name: 'Add teaching material', exact: true })
  await expect(generation.getByLabel('Add as', { exact: true })).toHaveValue('generate')
  await expect(generation.getByRole('button', { name: 'Generate draft', exact: true })).toBeEnabled()
  await generation.getByLabel('Add as', { exact: true }).selectOption('file')
  await generation.getByLabel('Title', { exact: true }).fill('Original HTML lesson')
  await generation.getByLabel('Teaching files').setInputFiles({
    name: 'lesson.html', mimeType: 'text/html', buffer: Buffer.from('<main>Original lesson</main>'),
  })
  await generation.getByRole('button', { name: 'Save material draft' }).click()
  const original = page.getByRole('dialog', { name: 'Original HTML lesson', exact: true })
  await expect(original.getByRole('region', { name: 'Original file lesson.html' })).toContainText('<main>Original lesson</main>')
  expect(extractions).toEqual([])
  expect((Object.values((fixture.getWorkspace() as typeof workspace).content).find(item => item.content.title === 'Original HTML lesson'))?.content)
    .toMatchObject({ originalAttachments: true, sections: [] })
})

test('student submits files and writes separate class and private comments across reload', async ({ page }) => {
  const { records } = await baselineUI(page, 'student')
  const publication = records.publications[0]
  publication.type = 'assessment'
  publication.content = { ...publication.content, submissionBin: true, fileAssessment: true }

  const comments: any[] = [], submissions: any[] = [], writes: string[] = []
  await page.route('**/api/ai?action=topic-work', route => {
    const input = route.request().postDataJSON()
    if (input.operation === 'read') return route.fulfill({ json: { bin: true, canComment: true, canSubmit: !submissions.length, comments, submissions } })
    writes.push(input.operation)
    if (input.operation === 'upload') return route.fulfill({ json: { bucket: 'edupulse-student-work', path: 'student/' + publication.id + '/' + crypto.randomUUID() + '/' + input.name, token: 'fixture' } })
    const timestamp = new Date().toISOString()
    if (input.operation === 'comment') comments.push({ ...input, author: 'Synthetic learner', postedAt: timestamp })
    if (input.operation === 'submit') submissions.push({ ...input, student: 'Synthetic learner', block: 'BSIT-1A', submittedAt: timestamp, files: input.files.map((file: { path: string }) => ({ ...file, name: file.path.split('/').at(-1) })) })
    return route.fulfill({ json: { saved: true } })
  })
  await page.route('**/storage/v1/object/upload/sign/**', route => route.fulfill({ json: { Key: 'fixture' } }))
  await page.goto('/#/courseware?course=' + publication.course_id + '&item=' + publication.id)
  const reader = page.getByRole('dialog', { name: publication.title, exact: true })
  await expect(reader.getByRole('button', { name: 'Start assessment' })).toHaveCount(0)
  const classComments = reader.getByRole('region', { name: 'Class comments', exact: true })
  const privateComments = reader.getByRole('region', { name: 'Private comments', exact: true })
  await classComments.getByLabel('Add a class comment').fill('Where do we start?')
  await classComments.getByRole('button', { name: 'Post comment' }).click()
  await expect(classComments.getByText('Where do we start?', { exact: true })).toBeVisible()
  await privateComments.getByLabel('Message your instructor').fill('Please check my outline.')
  await privateComments.getByRole('button', { name: 'Post comment' }).click()
  await expect(privateComments.getByText('Please check my outline.', { exact: true })).toBeVisible()
  await expect(classComments).not.toContainText('Please check my outline.')
  const submission = reader.getByRole('region', { name: 'Your work', exact: true })
  await submission.getByLabel('Attach files').setInputFiles(files.slice(0, 1))
  const dropZone = submission.locator('.topic-work-drop')
  await dropZone.dispatchEvent('drop', { dataTransfer: await page.evaluateHandle(() => {
    const transfer = new DataTransfer()
    transfer.items.add(new File(['examples.zip'], 'examples.zip', { type: 'application/zip' }))
    return transfer
  }) })
  await dropZone.dispatchEvent('drop', { dataTransfer: await page.evaluateHandle(() => {
    const transfer = new DataTransfer()
    transfer.setData('text/uri-list', 'https://example.org/project')
    return transfer
  }) })
  await expect(submission.getByLabel('Link', { exact: true })).toHaveValue('https://example.org/project')
  await submission.getByLabel('Written work').fill('Our completed work is attached.')
  page.once('dialog', dialog => dialog.accept())
  await submission.getByRole('button', { name: 'Submit work' }).click()
  await expect(submission.getByRole('button', { name: 'examples.zip', exact: true })).toBeVisible()
  expect(writes).toEqual(['comment', 'comment', 'upload', 'upload', 'submit'])
  await page.reload()
  await expect(submission.getByText('Our completed work is attached.', { exact: true })).toBeVisible()
  await expect(submission.getByRole('article', { name: 'Link: Submitted link' }).getByRole('link')).toHaveAttribute('href', 'https://example.org/project')
  await expect(privateComments.getByText('Please check my outline.', { exact: true })).toBeVisible()
  expect(writes).toEqual(['comment', 'comment', 'upload', 'upload', 'submit'])
})
