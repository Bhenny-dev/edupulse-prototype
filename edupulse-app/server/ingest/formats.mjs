// Untrusted-file extraction. This module runs inside a resource-limited worker
// with an empty environment (see sandbox.ts). It only reads the bytes it is
// given: no file paths, network fetches, scripts or embedded objects.

export const LIMITS = Object.freeze({ bytes: 4_000_000, pages: 300, characters: 400_000, zipEntries: 2_000, zipUncompressed: 60_000_000, zipRatio: 200, slides: 300, sheets: 20, rows: 5_000 })
export const SUPPORTED = Object.freeze(['pdf', 'docx', 'pptx', 'xlsx', 'html', 'markdown', 'text', 'csv'])

export class ExtractionError extends Error {
  /** @param {string} code @param {string} message */
  constructor(code, message) { super(message); this.name = 'ExtractionError'; this.code = code }
}

/** @param {Uint8Array} bytes @param {number} offset */
const u16 = (bytes, offset) => bytes[offset] | (bytes[offset + 1] << 8)
/** @param {Uint8Array} bytes @param {number} offset */
const u32 = (bytes, offset) => (u16(bytes, offset) + u16(bytes, offset + 2) * 65536)

/**
 * Reads the ZIP central directory without decompressing anything, so archive
 * bombs, encryption and ZIP64 are rejected before a parser touches the data.
 * @param {Uint8Array} bytes
 */
export function inspectZip(bytes) {
  let eocd = -1
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65_557); i--) if (u32(bytes, i) === 0x06054b50) { eocd = i; break }
  if (eocd < 0) throw new ExtractionError('INVALID_ARCHIVE', 'The Office file is damaged: its ZIP directory is missing.')
  const count = u16(bytes, eocd + 10), size = u32(bytes, eocd + 12), offset = u32(bytes, eocd + 16)
  if (count === 0xffff || offset === 0xffffffff) throw new ExtractionError('UNSUPPORTED_ARCHIVE', 'ZIP64 archives are not accepted.')
  if (count > LIMITS.zipEntries) throw new ExtractionError('ARCHIVE_LIMIT', 'The Office file contains too many internal parts.')
  if (offset + size > eocd) throw new ExtractionError('INVALID_ARCHIVE', 'The Office file has an invalid ZIP directory.')
  /** @type {string[]} */
  const names = []
  let total = 0, cursor = offset
  for (let n = 0; n < count; n++) {
    if (u32(bytes, cursor) !== 0x02014b50) throw new ExtractionError('INVALID_ARCHIVE', 'The Office file has a damaged ZIP entry.')
    const flags = u16(bytes, cursor + 8), compressed = u32(bytes, cursor + 20), uncompressed = u32(bytes, cursor + 24)
    const nameLength = u16(bytes, cursor + 28), extra = u16(bytes, cursor + 30), comment = u16(bytes, cursor + 32)
    if (flags & 1) throw new ExtractionError('ENCRYPTED', 'Password-protected Office files cannot be read. Save an unprotected copy first.')
    if (uncompressed > 1_000_000 && uncompressed / Math.max(compressed, 1) > LIMITS.zipRatio) throw new ExtractionError('ARCHIVE_BOMB', 'The Office file expands to an unsafe size and was rejected.')
    total += uncompressed
    names.push(new TextDecoder().decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength)))
    cursor += 46 + nameLength + extra + comment
  }
  if (total > LIMITS.zipUncompressed) throw new ExtractionError('ARCHIVE_BOMB', 'The Office file expands beyond the 60 MB safety limit.')
  return { entries: count, uncompressed: total, names }
}

/**
 * Detects the real format from file content. The extension must agree, so a
 * renamed executable or archive cannot pass as a document.
 * @param {Uint8Array} bytes @param {string} fileName
 */
export function sniff(bytes, fileName) {
  const extension = (fileName.toLowerCase().match(/\.([a-z0-9]{1,8})$/) || [])[1] || ''
  if (!bytes.length) throw new ExtractionError('EMPTY_FILE', 'The file is empty.')
  if (bytes.length > LIMITS.bytes) throw new ExtractionError('FILE_TOO_LARGE', 'Files must be 4 MB or smaller.')
  const head = new TextDecoder('latin1').decode(bytes.subarray(0, 8))
  if (head.startsWith('%PDF-')) {
    if (extension !== 'pdf') throw new ExtractionError('TYPE_MISMATCH', 'This file contains PDF data but does not have a .pdf name.')
    return { kind: 'pdf', mime: 'application/pdf' }
  }
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 3 && bytes[3] === 4) {
    const zip = inspectZip(bytes)
    if (zip.names.includes('word/document.xml')) { if (extension !== 'docx') throw new ExtractionError('TYPE_MISMATCH', 'This Word document must use the .docx extension.'); return { kind: 'docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', zip } }
    if (zip.names.includes('ppt/presentation.xml')) { if (extension !== 'pptx') throw new ExtractionError('TYPE_MISMATCH', 'This presentation must use the .pptx extension.'); return { kind: 'pptx', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', zip } }
    if (zip.names.includes('xl/workbook.xml')) { if (extension !== 'xlsx') throw new ExtractionError('TYPE_MISMATCH', 'This Excel workbook must use the .xlsx extension.'); return { kind: 'xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', zip } }
    throw new ExtractionError('UNSUPPORTED_TYPE', 'This ZIP archive is not a supported document.')
  }
  if (/^(doc|ppt|xls)$/.test(extension)) throw new ExtractionError('UNSUPPORTED_TYPE', 'Legacy Office formats (.doc, .ppt, .xls) are not supported. Save as .docx, .pptx or .xlsx.')
  if (bytes.subarray(0, 4096).includes(0) && !(bytes[0] === 0xff && bytes[1] === 0xfe) && !(bytes[0] === 0xfe && bytes[1] === 0xff)) throw new ExtractionError('UNSUPPORTED_TYPE', 'Binary files are not supported. Use PDF, DOCX, PPTX, XLSX, HTML, TXT, Markdown or CSV.')
  const kinds = { txt: 'text', text: 'text', md: 'markdown', markdown: 'markdown', csv: 'csv', html: 'html', htm: 'html' }
  const kind = kinds[/** @type {keyof typeof kinds} */ (extension)]
  if (!kind) throw new ExtractionError('UNSUPPORTED_TYPE', 'Supported files: PDF, DOCX, PPTX, XLSX, HTML, TXT, Markdown and CSV.')
  return { kind, mime: kind === 'html' ? 'text/html' : kind === 'csv' ? 'text/csv' : kind === 'markdown' ? 'text/markdown' : 'text/plain' }
}

/** @param {Uint8Array} bytes */
export function decodeText(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return { text: new TextDecoder('utf-16le').decode(bytes.subarray(2)), encoding: 'UTF-16LE' }
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return { text: new TextDecoder('utf-16be').decode(bytes.subarray(2)), encoding: 'UTF-16BE' }
  try { return { text: new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(bytes), encoding: 'UTF-8' } }
  catch { return { text: new TextDecoder('windows-1252').decode(bytes), encoding: 'Windows-1252 (fallback)' } }
}

const ENTITIES = /** @type {Record<string, string>} */ ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '—', ndash: '–', hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', copy: '©', reg: '®', bull: '•', middot: '·' })
/** @param {string} text */
export function decodeEntities(text) {
  return text.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (match, code) => {
    if (code[0] === '#') { const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10); return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : '' }
    return ENTITIES[code.toLowerCase()] ?? match
  })
}

/**
 * Converts HTML (uploaded pages or mammoth DOCX output) into structured text:
 * Markdown headings, list bullets and pipe-separated table rows. Scripts,
 * styles and embedded objects are discarded, never executed.
 * @param {string} html
 */
export function htmlToStructuredText(html) {
  const body = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|template|svg|math|iframe|object|embed|head)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<(script|style|noscript|template|svg|math|iframe|object|embed|head)\b[^>]*\/?>/gi, ' ')
  const inline = (/** @type {string} */ inner) => inner.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
  return decodeEntities(body
    .replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1\s*>/gi, (_, level, inner) => `\n\n${'#'.repeat(Number(level))} ${inline(inner)}\n\n`)
    // Table cells become one line per row, even when cells contain paragraphs.
    .replace(/<t([dh])\b[^>]*>([\s\S]*?)<\/t\1\s*>/gi, (_, __, inner) => `${inline(inner)} | `)
    .replace(/<li\b[^>]*>/gi, '\n- ')
    .replace(/<\/tr\s*>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|section|article|blockquote|ul|ol|table|li|pre|header|footer|figure|caption)\s*>/gi, '\n')
    .replace(/<[^>]+>/g, ' '))
    .replace(/[ \t ]+/g, ' ')
    .replace(/ *\| *\n/g, '\n')
    .replace(/\n /g, '\n')
}

/** Select the publication body before converting HTML to structured text. @param {string} html */
async function readablePage(html) {
  const { parse, serialize } = await import('parse5')
  const tree = parse(html)
  const skip = new Set(['nav','footer','aside','form','dialog','script','style','noscript','template','iframe','svg'])
  /** @type {import('parse5').DefaultTreeAdapterTypes.Element[]} */
  const main = []
  /** @type {typeof main} */
  const articles = []
  /** @param {import('parse5').DefaultTreeAdapterTypes.ParentNode} node */
  function clean(node, insideContent = false) {
    if (!node.childNodes) return
    node.childNodes = node.childNodes.filter(child => {
      if(!('tagName' in child))return true
      const attrs = Object.fromEntries(child.attrs.map(attr => [attr.name, attr.value]))
      const role = attrs.role || ''
      if (skip.has(child.tagName) || (!insideContent && child.tagName==='header') || 'hidden' in attrs || attrs['aria-hidden'] === 'true' ||
          /^(navigation|banner|contentinfo|complementary|dialog|advertisement)$/.test(role) ||
          /(?:^|[\s_-])(?:cookie-banner|cookie-consent|advertisement|social-share|related-posts)(?:$|[\s_-])/i.test([attrs.class,attrs.id].join(' '))) return false
      const isMain = child.tagName === 'main' || role === 'main'
      const article = child.tagName === 'article'
      if (!insideContent && (isMain || article)) (isMain ? main : articles).push(child)
      clean(child, insideContent || isMain || article)
      return true
    })
  }
  clean(tree)
  const roots = main.length ? main : articles.length ? articles : [tree]
  return htmlToStructuredText(roots.map(node => serialize(node)).join('\n'))
}

/** @param {string} xml */
const xmlText = xml => decodeEntities(xml)

/** Explicit citation metadata only; creation/modification dates are not publication dates.
 * @param {string} input @param {boolean} html */
export function citationMetadata(input, html = false) {
  const clean = (/** @type {unknown} */ value, max = 500) => typeof value === 'string' ? decodeEntities(value.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim().slice(0, max) : ''
  /** @type {Record<string,string[]>} */ const fields = Object.create(null)
  const add = (/** @type {string} */ key, /** @type {string} */ value) => { key = key.toLowerCase(); if (clean(value)) (fields[key] ??= []).push(clean(value, 1000)) }
  const head = input.slice(0, 150000)
  if (html) {
    for (const tag of head.matchAll(/<meta\b[^>]{0,4000}>/gi)) {
      /** @type {Record<string,string>} */ const attributes = Object.create(null)
      for (const attr of tag[0].matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) attributes[attr[1].toLowerCase()] = attr[2] ?? attr[3] ?? attr[4]
      add(attributes.name || attributes.property || '', attributes.content || '')
    }
    let count = 0
    for (const script of head.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi)) {
      if (++count > 8 || script[1].length > 50000) break
      try {
        const parsed = JSON.parse(script[1]), list = Array.isArray(parsed) ? parsed : [parsed, ...(Array.isArray(parsed?.['@graph']) ? parsed['@graph'] : [])]
        const item = list.find(row => row && ['Book','Article','ScholarlyArticle','TechArticle','Report','BlogPosting'].some(type => (Array.isArray(row['@type']) ? row['@type'] : [row['@type']]).includes(type)))
        if (!item) continue
        add('ld:title', item.headline || item.name)
        for (const author of Array.isArray(item.author) ? item.author : [item.author]) add('ld:author', typeof author === 'string' ? author : author?.name)
        add('ld:date', item.datePublished); add('ld:publisher', typeof item.publisher === 'string' ? item.publisher : item.publisher?.name); add('ld:isbn', item.isbn)
        if (typeof item.identifier === 'string' && /^(?:https?:\/\/(?:dx\.)?doi.org\/)?10\.\d{4,9}\//i.test(item.identifier)) add('ld:doi', item.identifier)
        break
      } catch { /* Malformed page metadata is not inferred from the article body. */ }
    }
  } else {
    const front = head.match(/^---\s*\r?\n([\s\S]{0,12000}?)\r?\n---(?:\r?\n|$)/)?.[1] || ''
    for (const field of front.matchAll(/^(title|author|authors|year|date|publisher|doi|isbn):\s*([^\r\n]+)$/gmi)) add(field[1], field[2].replace(/^["']|["']$/g, ''))
  }
  const first = (/** @type {string[]} */ keys) => keys.map(key => fields[key]?.[0]).find(Boolean) || ''
  const title = first(['citation_title','dc.title','dcterms.title','ld:title','title'])
  const titleFallback = html ? clean(head.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]) || clean(head.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]) : clean(head.match(/^#\s+(.+)$/m)?.[1])
  const authors = ['citation_author','dc.creator','dcterms.creator','ld:author','authors','author'].map(key => fields[key]).find(Boolean) || []
  const date = first(['citation_publication_date','citation_date','dc.date','dcterms.issued','article:published_time','ld:date','year','date'])
  const doi = first(['citation_doi','dc.identifier.doi','ld:doi','doi']).replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '')
  return { title: (title || titleFallback).slice(0,500), author: [...new Set(authors)].join(', ').slice(0,1000), year: date.match(/^([12]\d{3})(?:\D|$)/)?.[1] || '', publisher: first(['citation_publisher','dc.publisher','dcterms.publisher','ld:publisher','publisher']).slice(0,500), doi: /^10\.\d{4,9}\/\S+$/i.test(doi) ? doi.slice(0,300) : '', isbn: first(['citation_isbn','ld:isbn','isbn']).slice(0,80), titleOrigin: title ? 'citation metadata' : titleFallback ? 'document heading' : 'file name' }
}

/** @param {Uint8Array} bytes */
async function extractPdf(bytes) {
  const { getDocumentProxy, extractText, getMeta } = await import('unpdf')
  // unpdf's serverless PDF.js build has no eval-based code path (PostScript
  // functions compile to WebAssembly), closing the CVE-2024-4367 class of font
  // exploits. Fonts are parsed for text only, never installed or rendered.
  const pdf = await getDocumentProxy(new Uint8Array(bytes), { disableFontFace: true, useSystemFonts: false, verbosity: 0 })
  try {
    if (pdf.numPages > LIMITS.pages) throw new ExtractionError('PAGE_LIMIT', `PDFs are limited to ${LIMITS.pages} pages. Split the document first.`)
    const [{ text }, meta] = await Promise.all([extractText(pdf, { mergePages: false }), getMeta(pdf).catch(() => ({ info: {} }))])
    const pages = text.map((page, index) => ({ page: index + 1, text: page }))
    const info = /** @type {Record<string, unknown>} */ (meta.info || {})
    return { pages, meta: { title: typeof info.Title === 'string' ? info.Title.slice(0, 500) : '', author: typeof info.Author === 'string' ? info.Author.slice(0, 1000) : '', pageCount: pdf.numPages } }
  } finally { await pdf.loadingTask.destroy() }
}

/** @param {Uint8Array} bytes */
async function extractDocx(bytes) {
  const mammoth = (await import('mammoth')).default
  // Node's mammoth reads { buffer }; a { path } input is never used. Images are
  // never decoded and linked external files are never opened.
  const result = await mammoth.convertToHtml({ buffer: Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength) }, { externalFileAccess: false, ignoreEmptyParagraphs: true, convertImage: mammoth.images.imgElement(async () => ({ src: '' })) })
  const JSZip = (await import('jszip')).default, zip = await JSZip.loadAsync(bytes)
  const core = await zip.file('docProps/core.xml')?.async('string') || ''
  const field = (/** @type {string} */ tag) => decodeEntities(core.match(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'))?.[1] || '').replace(/<[^>]*>/g,'').trim()
  return { text: htmlToStructuredText(result.value), meta: { messages: result.messages.length, title: field('dc:title').slice(0,500), author: field('dc:creator').slice(0,1000), titleOrigin: 'document metadata' } }
}

/** @param {Uint8Array} bytes */
async function extractPptx(bytes) {
  const JSZip = (await import('jszip')).default
  const zip = await JSZip.loadAsync(bytes)
  const read = async (/** @type {string} */ path) => { const file = zip.file(path); return file ? file.async('string') : '' }
  const [presentation, rels] = await Promise.all([read('ppt/presentation.xml'), read('ppt/_rels/presentation.xml.rels')])
  /** @type {Record<string, string>} */
  const targets = {}
  for (const match of rels.matchAll(/<Relationship\b[^>]*\bId="([^"]+)"[^>]*\bTarget="([^"]+)"/g)) targets[match[1]] = match[2]
  for (const match of rels.matchAll(/<Relationship\b[^>]*\bTarget="([^"]+)"[^>]*\bId="([^"]+)"/g)) targets[match[2]] ??= match[1]
  // Slide order comes from the presentation's slide list, not file names.
  let order = [...presentation.matchAll(/<p:sldId\b[^>]*\br:id="([^"]+)"/g)].map(m => targets[m[1]]).filter(Boolean).map(t => `ppt/${t.replace(/^\/?ppt\//, '').replace(/^\.\.\//, '')}`)
  if (!order.length) order = Object.keys(zip.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => Number(a.match(/\d+/g)?.pop()) - Number(b.match(/\d+/g)?.pop()))
  if (order.length > LIMITS.slides) throw new ExtractionError('PAGE_LIMIT', `Presentations are limited to ${LIMITS.slides} slides.`)
  const paragraphs = (/** @type {string} */ xml) => [...xml.matchAll(/<a:p\b[\s\S]*?<\/a:p>/g)].map(p => [...p[0].matchAll(/<a:t>([^<]*)<\/a:t>/g)].map(t => xmlText(t[1])).join('')).map(s => s.trim()).filter(Boolean)
  const pages = []
  for (const [index, path] of order.entries()) {
    const slide = paragraphs(await read(path))
    const slideRels = await read(path.replace(/slides\/(slide\d+\.xml)$/, 'slides/_rels/$1.rels'))
    const notesTarget = slideRels.match(/Target="\.\.\/notesSlides\/(notesSlide\d+\.xml)"/)?.[1]
    const notes = notesTarget ? paragraphs(await read(`ppt/notesSlides/${notesTarget}`)).filter(line => !/^\d+$/.test(line)) : []
    const [title, ...rest] = slide
    pages.push({ page: index + 1, text: [title ? `## ${title}` : '', ...rest, notes.length ? `Speaker notes: ${notes.join(' ')}` : ''].filter(Boolean).join('\n') })
  }
  return { pages, meta: { slideCount: order.length } }
}

const csvCell = (/** @type {string} */ value) => /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
/** Column letters of a cell reference ("AB12" → 27). */
const columnIndex = (/** @type {string} */ ref) => [...(ref.match(/^[A-Z]+/) || [''])[0]].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1
const cellText = (/** @type {string} */ xml) => [...xml.matchAll(/<t\b[^>]*>([^<]*)<\/t>/g)].map(t => xmlText(t[1])).join('')

/**
 * Reads every visible worksheet as comma-separated rows under a "## Sheet" heading,
 * so class lists and tables keep their columns. Formulas are never evaluated: only
 * the value Excel last saved is read. Hidden sheets and embedded objects are ignored.
 * @param {Uint8Array} bytes
 */
async function extractXlsx(bytes) {
  const JSZip = (await import('jszip')).default
  const zip = await JSZip.loadAsync(bytes)
  const read = async (/** @type {string} */ path) => { const file = zip.file(path); return file ? file.async('string') : '' }
  const [workbook, rels, shared] = await Promise.all([read('xl/workbook.xml'), read('xl/_rels/workbook.xml.rels'), read('xl/sharedStrings.xml')])
  const strings = [...shared.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map(si => cellText(si[1]))
  /** @type {Record<string, string>} */
  const targets = {}
  for (const match of rels.matchAll(/<Relationship\b[^>]*>/g)) {
    const id = /\bId="([^"]+)"/.exec(match[0])?.[1], target = /\bTarget="([^"]+)"/.exec(match[0])?.[1]
    if (id && target) targets[id] = `xl/${target.replace(/^\/?xl\//, '')}`
  }
  const sheets = [...workbook.matchAll(/<sheet\b[^>]*>/g)]
    .map(m => ({ name: xmlText(/\bname="([^"]*)"/.exec(m[0])?.[1] || 'Sheet'), hidden: /\bstate="(?:hidden|veryHidden)"/.test(m[0]), path: targets[/\br:id="([^"]+)"/.exec(m[0])?.[1] || ''] }))
    .filter(sheet => sheet.path && !sheet.hidden)
  if (sheets.length > LIMITS.sheets) throw new ExtractionError('PAGE_LIMIT', `Workbooks are limited to ${LIMITS.sheets} visible sheets.`)
  const parts = []
  let totalRows = 0
  for (const sheet of sheets) {
    const xml = await read(sheet.path)
    const rows = []
    for (const row of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      if (++totalRows > LIMITS.rows) throw new ExtractionError('PAGE_LIMIT', `Workbooks are limited to ${LIMITS.rows.toLocaleString()} rows.`)
      /** @type {string[]} */
      const cells = []
      for (const cell of row[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const attributes = cell[1], body = cell[2] || ''
        const ref = /\br="([A-Z]+)\d+"/.exec(attributes)?.[1], type = /\bt="([^"]+)"/.exec(attributes)?.[1]
        const raw = /<v>([^<]*)<\/v>/.exec(body)?.[1]
        const value = type === 's' ? strings[Number(raw)] ?? '' : type === 'inlineStr' ? cellText(body) : type === 'b' ? (raw === '1' ? 'TRUE' : 'FALSE') : xmlText(raw ?? '')
        const index = ref ? columnIndex(ref) : cells.length
        if (index > 200) continue
        while (cells.length < index) cells.push('')
        cells[index] = value.replace(/\s+/g, ' ').trim()
      }
      if (cells.some(Boolean)) rows.push(cells.map(csvCell).join(',').replace(/,+$/, ''))
    }
    if (rows.length) parts.push(`## ${sheet.name}\n${rows.join('\n')}`)
  }
  return { text: parts.join('\n\n'), meta: { sheetCount: sheets.length, rows: totalRows } }
}

/**
 * Extracts structured text. Paged formats insert [[Page n]] / [[Slide n]]
 * markers so chunks keep their location for citations.
 * @param {Uint8Array} bytes @param {string} fileName
 */
export async function extractDocument(bytes, fileName) {
  const type = sniff(bytes, fileName)
  /** @type {{ page: number, text: string }[] | undefined} */
  let pages
  /** @type {Record<string, unknown>} */
  let meta = {}
  let text = ''
  if (type.kind === 'pdf') ({ pages, meta } = await extractPdf(bytes))
  else if (type.kind === 'pptx') ({ pages, meta } = await extractPptx(bytes))
  else if (type.kind === 'docx') ({ text, meta } = await extractDocx(bytes))
  else if (type.kind === 'xlsx') ({ text, meta } = await extractXlsx(bytes))
  else {
    const decoded = decodeText(bytes)
    meta = { encoding: decoded.encoding, ...citationMetadata(decoded.text, type.kind === 'html') }
    text = type.kind === 'html' ? await readablePage(decoded.text) : decoded.text
  }
  if (pages) {
    const label = type.kind === 'pptx' ? 'Slide' : 'Page'
    text = pages.map(p => `[[${label} ${p.page}]]\n${p.text}`).join('\n\n')
  }
  if (text.length > LIMITS.characters) throw new ExtractionError('TEXT_LIMIT', 'The extracted text exceeds 400,000 characters. Split the document into smaller files.')
  const zip = 'zip' in type && type.zip ? { entries: type.zip.entries, uncompressed: type.zip.uncompressed } : null
  // Plain text that keeps [[Page n]] markers (OCR output or a reviewed extraction) still reports its pages.
  const marked = !pages && (type.kind === 'text' || type.kind === 'markdown') && /^\[\[Page \d{1,4}\]\][ \t]*\r?$/m.test(text) ? text.split(/^\[\[Page \d{1,4}\]\][ \t]*\r?$/m).slice(1) : null
  return { kind: type.kind, mime: type.mime, text, pageTexts: (pages?.map(p => p.text) || marked || []).map(page => page.trim().length), meta, zip }
}
