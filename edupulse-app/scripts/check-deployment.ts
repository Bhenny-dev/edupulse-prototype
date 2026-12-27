import { readFile, readdir, mkdir, mkdtemp, writeFile, rm } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { join, dirname, resolve, basename } from 'node:path'
import { pathToFileURL } from 'node:url'
import { execFileSync } from 'node:child_process'
import { stripTypeScriptTypes } from 'node:module'
import { handleRequest } from '../server/http.js'

// Vite/tsx accept extensionless imports that fail in the native serverless ESM runtime.
// Load the shared buddy modules after compilation with plain Node, without a TS loader.
const nativeDir = await mkdtemp(join(tmpdir(), 'edupulse-native-esm-'))
try {
  await writeFile(join(nativeDir, 'package.json'), '{"type":"module"}')
  for (const name of ['buddies', 'quickReplies']) {
    const source = await readFile(`src/agents/${name}.ts`, 'utf8')
    const emitted = stripTypeScriptTypes(source)
    await writeFile(join(nativeDir, `${name}.js`), emitted)
  }
  await mkdir(join(nativeDir, 'rag'))
  for (const name of ['systemChatPolicy', 'rag/lookup', 'rag/text']) {
    await writeFile(join(nativeDir, `${name}.js`), stripTypeScriptTypes(await readFile(`src/lib/${name}.ts`, 'utf8')))
  }
  execFileSync(process.execPath, ['--input-type=module', '-e', `const {contentGenerationRequest}=await import(${JSON.stringify(pathToFileURL(join(nativeDir,'systemChatPolicy.js')).href)});if(contentGenerationRequest('hello'))throw new Error('Ordinary chat cannot generate')`], {env:{...process.env,NODE_OPTIONS:''},stdio:'pipe'})
  execFileSync(process.execPath, ['--input-type=module', '-e', `const { BUDDIES } = await import(${JSON.stringify(pathToFileURL(join(nativeDir, 'buddies.js')).href)}); if (BUDDIES.length !== 6) throw new Error('Missing buddy definitions')`], { env: { ...process.env, NODE_OPTIONS: '' }, stdio: 'pipe' })
} finally {
  assert.equal(dirname(resolve(nativeDir)), resolve(tmpdir()))
  assert(basename(nativeDir).startsWith('edupulse-native-esm-'))
  await rm(nativeDir, { recursive: true, force: true })
}

const config = JSON.parse(await readFile('vercel.json', 'utf8'))
assert.deepEqual(config.functions['api/ai.ts'].regions ?? config.regions, ['sin1'], 'EduPulse API must run in the linked Supabase region')
assert(config.functions['api/ai.ts'].maxDuration >= 120)
assert(!JSON.stringify(config).includes('onnxruntime') && !JSON.stringify(config).includes('models/**'), 'Production must not package local inference models')
const pkg = JSON.parse(await readFile('package.json', 'utf8'))
const dependencyNames = [...Object.keys(pkg.dependencies || {}), ...Object.keys(pkg.devDependencies || {})]
assert(!dependencyNames.some(name => /onnxruntime|tesseract|huggingface\/tokenizers|@mlc-ai\/web-llm|(?:@huggingface|@xenova)\/transformers/i.test(name)), 'On-device model runtimes must not be installed')
assert(!Object.hasOwn(pkg.scripts, 'models:fetch'), 'Release verification must not download local models')
const csp = (config.headers?.[0]?.headers as { key: string; value: string }[] | undefined)?.find(h => h.key === 'Content-Security-Policy')?.value || ''
assert(/script-src 'self' 'wasm-unsafe-eval';/.test(csp) && /frame-ancestors 'none'/.test(csp) && !csp.replace("'wasm-unsafe-eval'", '').includes("'unsafe-eval'"), 'A strict Content-Security-Policy must be served')
const rewrite = new RegExp(`^${config.rewrites[0].source}$`)
assert(!rewrite.test('/api/ai'), 'SPA fallback must not swallow the API')
assert(rewrite.test('/settings'), 'SPA fallback must handle frontend routes')
assert((await readFile('dist/index.html', 'utf8')).includes('/assets/'))
// Preview personas belong to development and the documentation capture build (dist-capture), never to production.
for (const file of (await readdir('dist/assets')).filter(name => name.endsWith('.js'))) assert(!(await readFile(`dist/assets/${file}`, 'utf8')).includes('login-quick-access'), 'The production build must not contain preview sign-in personas')
// PDF.js decoders are for rendering previews only. No local OCR or inference bundles ship.
for (const file of ['pdf/jbig2.wasm', 'pdf/openjpeg.wasm', 'pdf/qcms_bg.wasm']) assert((await readFile(`dist/pdf-assets/${file}`)).byteLength > 50_000, `dist/pdf-assets/${file} must be built for PDF previews`)
assert(!((await readdir('dist')).includes('ocr') || (await readdir('dist')).includes('models')), 'No local OCR or model directories may ship')
process.env.VERCEL = '1'
process.env.AI_PROVIDER = 'retrieval'
const health = await handleRequest(new Request('https://edupulse.test/api/ai?action=health'))
assert.equal(health.status, 200)
const response = await handleRequest(new Request('https://edupulse.test/api/ai?action=chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'How do I publish courseware?' }) }))
const result = await response.json()
assert.equal(response.status, 200)
assert.equal(result.mode, 'retrieval')
assert(result.sources.length > 0)
assert.equal(result.verification.unsupported, 0, 'Quoted excerpts must verify against their sources')
assert.equal(result.provider, 'system-search', 'Simple system help must not consume hosted generation')
assert.equal(result.lookup.scope, 'system')
const research = await handleRequest(new Request('https://edupulse.test/api/ai?action=chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'Explain in detail how to publish courseware using EduPulse. Use system sources only.' }) }))
assert.equal(research.status, 200)
const researchBody = await research.json()
assert(researchBody.sources.length > 0)
assert.equal(researchBody.provider, 'system-search', 'Detailed application questions must use system retrieval without hosted generation')
assert.equal(researchBody.lookup.scope, 'system')
assert(!researchBody.trace.some((s: { agent: string }) => s.agent === 'Writer' || s.agent === 'Ranker'), 'System help must not use a hosted writer or source ranker')
const healthBody = await (await handleRequest(new Request('https://edupulse.test/api/ai?action=health'))).json()
assert.match(healthBody.pipeline.retrieval, /keyword/i, 'Source retrieval must use the model-free keyword path')
assert(!('embeddings' in healthBody.pipeline), 'Health must not advertise an on-device embedding model')
const extract = await handleRequest(new Request('https://edupulse.test/api/ai?action=extract', { method: 'POST', headers: { 'X-File-Name': 'check.md' }, body: '# Deployment check\n\nThe sandbox extracts this Markdown document and reports its quality before indexing.' }))
assert.equal(extract.status, 200, 'Sandboxed extraction must run in the serverless runtime')
const workspace = await handleRequest(new Request('https://edupulse.test/api/ai?action=workspace'))
assert.equal(workspace.status, 200)
assert.deepEqual(await workspace.json(), { revision: 0, data: null, updated_at: null, mode: 'preview' })
const deniedSave = await handleRequest(new Request('https://edupulse.test/api/ai?action=workspace', { method: 'PUT', body: JSON.stringify({ revision: 0, data: { syllabi: [], content: {} } }) }))
assert.equal(deniedSave.status, 403)
if (process.env.DEPLOYMENT_URL) {
  const url = process.env.DEPLOYMENT_URL
  const home = await fetch(`${url}/`, { signal: AbortSignal.timeout(15000) })
  assert.equal(home.status, 200, 'Home page status')
  const appShell = await home.text()
  for (const path of ['/api/ai?action=health', '/api/ai?action=workspace']) {
    const res = await fetch(`${url}${path}`, { signal: AbortSignal.timeout(15000) })
    assert.equal(res.status, 200, `${path} status`)
    assert(res.headers.get('content-type')?.includes('application/json'))
  }
  const decoder = await fetch(`${url}/pdf-assets/pdf/jbig2.wasm`, { signal: AbortSignal.timeout(15000) })
  assert(decoder.ok && (decoder.headers.get('content-type') || '').includes('application/wasm'), 'The PDF preview decoder must be served as WebAssembly, not the SPA fallback')
  // Rewritten missing paths can return the app shell with status 200.
  const retiredOcr = await fetch(`${url}/ocr/worker.min.js`, { signal: AbortSignal.timeout(15000) })
  if (retiredOcr.status !== 404) {
    assert(retiredOcr.ok && retiredOcr.headers.get('content-type')?.includes('text/html'), 'The retired OCR worker must not be served')
    assert.equal(await retiredOcr.text(), appShell, 'A rewritten OCR path must serve the same app shell as the home page')
  }
  console.log(`Live deployment checked: ${url}`)
}
console.log('Deployment checks passed: built assets, API routing, serverless health and public retrieval.')
