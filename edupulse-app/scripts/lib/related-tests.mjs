// Which tests cover a change: native test files that reach a changed file through their imports or
// read it by name, and the browser specs that use the wording and class names of a changed screen.
import { posix } from 'node:path'

const CODE = /\.(jsx?|tsx?|mjs|cjs)$/
const NATIVE = /^tests\/[^/]+\.test\.ts$/
const SCREEN = /^src\/.*\.(jsx|css)$/
const IMPORT = /(?:import|export)\s[^'"`;]*?from\s*['"]([^'"]+)['"]|import\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]|new URL\(\s*['"]([^'"]+)['"]/g
const ENDINGS = ['', '.ts', '.tsx', '.js', '.jsx', '.mjs', '/index.ts', '/index.js', '/index.jsx']

/** @param {string} from @param {string} spec @param {Set<string>} files */
export function resolveImport(from, spec, files) {
  if (!spec.startsWith('.')) return null
  const base = posix.normalize(posix.join(posix.dirname(from), spec.replace(/[?#].*$/, '')))
  for (const end of ENDINGS) if (files.has(base + end)) return base + end
  for (const end of ['.ts', '.tsx']) { const typed = base.replace(/\.jsx?$/, '') + end; if (files.has(typed)) return typed }
  return null
}

/** The wording and class names one file puts on a screen.
 * @param {string} text */
const phrases = text => new Set([...text.matchAll(/['"`>]([^'"`<>{}\n]{6,80})['"`<{]/g)].flatMap(match => {
  const value = match[1].trim()
  return /^[A-Z].*[a-z]/.test(value) ? [value] : value.split(/\s+/).filter(word => /^[a-z]+(-[a-z0-9]+)+$/.test(word))
}))

/** @param {Record<string, string>} text @returns {(start: string) => string[]} every file one file reaches through its imports */
export function importGraph(text) {
  const files = new Set(Object.keys(text))
  const imports = Object.fromEntries([...files].filter(file => CODE.test(file)).map(file => [file, [...text[file].matchAll(IMPORT)].map(match => resolveImport(file, match.slice(1).find(Boolean) || '', files)).filter(Boolean)]))
  return start => { const seen = new Set(), queue = [start]; while (queue.length) { const file = /** @type {string} */ (queue.pop()); if (!seen.has(file)) { seen.add(file); queue.push(.../** @type {string[]} */ (imports[file] || [])) } } return [...seen] }
}

/** Native tests whose result can differ on Vercel: they reach the server configuration, which reads VERCEL.
 * @param {Record<string, string>} text */
export function hostedTests(text) {
  const reach = importGraph(text)
  return Object.keys(text).filter(file => NATIVE.test(file) && reach(file).some(path => /process\.env\.VERCEL\b/.test(text[path]))).sort()
}

/** @param {Record<string, string>} text contents of every project file, by path from the app folder
 * @param {string[]} changed changed paths from the app folder
 * @returns {{native: string[], browser: string[]}} */
export function relatedTests(text, changed) {
  const files = new Set(Object.keys(text)), reach = importGraph(text)
  // A file that no import can lead to (a migration, a stylesheet, a deleted module) is matched by its name.
  const named = changed.filter(file => !/^tests\//.test(file)).map(file => posix.basename(file).replace(/\.[^.]+$/, '')).filter(name => name.length > 5)
  const native = [...files].filter(file => NATIVE.test(file)).filter(file => {
    const reached = reach(file)
    return changed.some(path => reached.includes(path)) || reached.some(path => path.startsWith('tests/') && named.some(name => text[path].includes(name)))
  }).sort()
  const specs = [...files].filter(file => /^tests\/browser\/.*\.spec\.ts$/.test(file))
  const specText = Object.fromEntries(specs.map(spec => [spec, reach(spec).filter(path => path.startsWith('tests/')).map(path => text[path]).join('\n')]))
  /** @type {Map<string, number>} */
  const score = new Map()
  for (const file of changed.filter(path => SCREEN.test(path) && files.has(path))) for (const phrase of phrases(text[file])) {
    const users = specs.filter(spec => specText[spec].includes(phrase))
    if (users.length && users.length < 9) for (const spec of users) score.set(spec, (score.get(spec) || 0) + 1 / users.length)
  }
  const ranked = [...score].sort((a, b) => b[1] - a[1]).filter(([, value], _, all) => value >= 1 && value >= all[0][1] / 4).slice(0, 4).map(([spec]) => spec)
  return { native, browser: [...new Set([...changed.filter(path => specs.includes(path)), ...ranked])] }
}
