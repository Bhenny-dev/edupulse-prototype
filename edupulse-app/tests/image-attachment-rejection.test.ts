import test from 'node:test'
import assert from 'node:assert/strict'
import { CHAT_UPLOAD_ACCEPT, isImageFile, readReferenceFile } from '../src/lib/aiClient.js'

test('image attachments are rejected before any upload or local model processing', async () => {
  for (const [name, type] of [['board.png', 'image/png'], ['photo.jpeg', 'image/jpeg'], ['diagram.webp', 'image/webp']]) {
    const file = new File([new Uint8Array([1, 2, 3])], name, { type })
    assert.equal(isImageFile(file), true)
    await assert.rejects(readReferenceFile(file), /Image files are not supported/)
  }
  const accepted = CHAT_UPLOAD_ACCEPT.split(',')
  assert.ok(!accepted.some(type => type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(type)))
})
