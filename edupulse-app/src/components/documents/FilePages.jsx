import { useEffect, useMemo, useRef, useState } from 'react'
import useNearViewport from './useNearViewport'
import { LoadingStatus } from '../ui/LoadingFeedback'
import { markCitedText, scrollToSource, sourceRange } from './sourceAnchors'
import './file-pages.css'

/** One page of a PDF, drawn only when it is near the visible area. */
function PdfPage({ pdf, number, total, ratio, onFail, anchor }) {
  const box = useRef(null), canvas = useRef(null), near = useNearViewport(box), [drawn, setDrawn] = useState(false)
  const firstMark = useRef(null), aligned = useRef(null)
  useEffect(() => {
    if (anchor) scrollToSource(firstMark.current || box.current)
  }, [anchor])
  useEffect(() => {
    if (anchor && drawn && aligned.current!==anchor) {
      aligned.current=anchor
      scrollToSource(firstMark.current || box.current)
    }
  }, [anchor,drawn])
  useEffect(() => {
    // A page far from the reader gives its pixels back, so a long scan stays light on a phone.
    if (!near) { canvas.current.width = 0; canvas.current.height = 0; setDrawn(false); return undefined }
    let cancelled = false, task
    ;(async () => {
      const page = await pdf.getPage(number)
      const base = page.getViewport({ scale: 1 }), scale = Math.min(window.devicePixelRatio || 1, 2) * Math.max(box.current.clientWidth || 800, 600) / base.width
      const viewport = page.getViewport({ scale }), element = canvas.current
      element.width = Math.floor(viewport.width); element.height = Math.floor(viewport.height)
      task = page.render({ canvasContext: element.getContext('2d'), canvas: element, viewport })
      await task.promise
      if (!cancelled) setDrawn(true)
    })().catch(failure => { if (!cancelled && failure?.name !== 'RenderingCancelledException') onFail() })
    return () => { cancelled = true; task?.cancel() }
  }, [near, pdf, number, onFail])
  return <div ref={box} className={anchor ? 'retained-page cited-pdf-page' : 'retained-page'} data-page={number} data-drawn={drawn} style={drawn ? undefined : { aspectRatio: ratio }}>
    <canvas ref={canvas} role="img" aria-label={`Page ${number} of ${total} of the uploaded file`} />
    {anchor?.marks.map((style, index) => <span key={index} ref={index === 0 ? firstMark : undefined} className="cited-pdf-mark" style={style} aria-hidden="true" />)}
  </div>
}

async function pdfCitation(pdf, citation, cancelled) {
  const stated = citation.page > 0 && citation.page <= pdf.numPages ? citation.page : null
  const pages = [stated, ...Array.from({ length: pdf.numPages }, (_, i) => i + 1).filter(page => page !== stated)].filter(Boolean)
  if (citation.quote) for (const number of pages) {
    if (cancelled()) return null
    const page = await pdf.getPage(number), view = page.getViewport({ scale: 1 })
    const { items } = await page.getTextContent()
    let text = ''
    const spans = items.filter(item => item.str).map(item => {
      const start = text.length
      text += item.str + ' '
      return { item, start, end: text.length - 1 }
    })
    const range = sourceRange(text, citation.quote)
    if (!range) continue
    const marks = spans.filter(span => span.end > range.start && span.start < range.end).map(({item}) => {
      const [a, b, , , x, y] = item.transform
      const axis = Math.hypot(a, b) || 1, dx = a / axis, dy = b / axis
      const corners = [[x + dy * item.height * .18, y - dx * item.height * .18], [x + dx * item.width - dy * item.height * .82, y + dy * item.width + dx * item.height * .82]]
      const [[x1,y1],[x2,y2]] = corners.map(([px,py]) => view.convertToViewportPoint(px, py))
      return { left: `${Math.min(x1,x2) / view.width * 100}%`, top: `${Math.min(y1,y2) / view.height * 100}%`, width: `${Math.abs(x2-x1) / view.width * 100}%`, height: `${Math.abs(y2-y1) / view.height * 100}%` }
    })
    return { number, marks }
  }
  return { number: stated, marks: [] }
}

export function PdfPages({ bytes, onFail, citation }) {
  const [doc, setDoc] = useState(null)
  useEffect(() => {
    let cancelled = false, loaded
    ;(async () => {
      const { getDocumentProxy } = await import('unpdf')
      // Same eval-free build and options as OCR: glyphs are drawn without FontFace, and the image decoders (scans) come from this origin, as the CSP requires.
      loaded = await getDocumentProxy(bytes.slice(), { disableFontFace: true, verbosity: 0, wasmUrl: new URL('/ocr/pdf/', window.location.origin).href })
      const first = await loaded.getPage(1), view = first.getViewport({ scale: 1 })
      if (cancelled) { await loaded.loadingTask.destroy(); return }
      setDoc({ pdf: loaded, total: loaded.numPages, ratio: `${view.width} / ${view.height}` })
    })().catch(() => { if (!cancelled) onFail() })
    return () => { cancelled = true; setDoc(null); loaded?.loadingTask.destroy() }
  }, [bytes, onFail])
  const [anchor, setAnchor] = useState(null)
  useEffect(() => {
    setAnchor(null)
    if (!doc || !citation) return undefined
    let cancelled = false
    void pdfCitation(doc.pdf,citation,()=>cancelled).then(result => { if (!cancelled) setAnchor(result) }).catch(() => { if (!cancelled) setAnchor({number:null,marks:[]}) })
    return () => { cancelled = true }
  }, [doc, citation])
  if (!doc) return <LoadingStatus label="Opening the uploaded file..." />
  return <>{citation && <p className="cited-file-status text-sm" role="status">{!anchor ? 'Locating the cited passage…' : anchor.marks.length ? `Highlighted on page ${anchor.number}` : anchor.number ? `Opened page ${anchor.number}. No matching text was found on its readable layer.` : 'No matching text was found in the original file.'}</p>}
    <div className="retained-pages">{Array.from({ length: doc.total }, (_, index) => <PdfPage key={index} pdf={doc.pdf} number={index + 1} total={doc.total} ratio={doc.ratio} onFail={onFail} anchor={anchor?.number === index + 1 ? anchor : null} />)}</div></>
}

const KEEP = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'STRONG', 'EM', 'B', 'I', 'U', 'BR', 'SUP', 'SUB', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TD', 'TH'])
const INLINE_IMAGE = /^data:image\/(?:png|jpe?g|gif|webp);base64,[a-z0-9+/=]+$/i
/** Copies only plain document structure: text, lists, tables with their merged cells and embedded pictures. No links, scripts or styles. */
function copyStructure(from, into, doc) {
  for (const child of from.childNodes) {
    if (child.nodeType === 1 && /^(?:SCRIPT|STYLE|NOSCRIPT|IFRAME|OBJECT|TEMPLATE)$/.test(child.tagName)) continue
    if (child.nodeType === 3) into.append(doc.createTextNode(child.textContent))
    else if (child.nodeType === 1 && child.tagName === 'IMG') {
      const source = child.getAttribute('src') || ''
      if (INLINE_IMAGE.test(source)) { const image = doc.createElement('img'); image.setAttribute('src', source); image.setAttribute('alt', (child.getAttribute('alt') || '').slice(0, 200)); into.append(image) }
    } else if (child.nodeType === 1 && KEEP.has(child.tagName)) {
      const copy = doc.createElement(child.tagName.toLowerCase())
      for (const name of ['colspan', 'rowspan']) if (/^\d{1,2}$/.test(child.getAttribute(name) || '')) copy.setAttribute(name, child.getAttribute(name))
      copyStructure(child, copy, doc); into.append(copy)
    } else if (child.nodeType === 1) copyStructure(child, into, doc)
  }
}
const WORD_STYLE = 'body{font:15px/1.5 system-ui,sans-serif;color:#111827;margin:24px}table{border-collapse:collapse;width:100%;margin:12px 0}td,th{border:1px solid #9ca3af;padding:6px 8px;vertical-align:top;text-align:left}p{margin:0 0 8px}img{max-width:100%;height:auto}'

/** A browser cannot open a Word file, so its own content is shown in a script-free frame. */
export function WordPages({ bytes, onFail, flow = false, citation, format = 'docx' }) {
  const [html, setHtml] = useState('')
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const markup = format === 'html' ? new TextDecoder().decode(bytes) : (await (await import('mammoth')).convertToHtml({ arrayBuffer: bytes.slice().buffer })).value
      const source = new DOMParser().parseFromString(markup, 'text/html'), clean = new DOMParser().parseFromString('<body></body>', 'text/html')
      copyStructure(source.body, clean.body, clean)
      if (!cancelled) setHtml(`<!doctype html><meta charset="utf-8"><style>${WORD_STYLE}</style>${clean.body.innerHTML}`)
    })().catch(() => { if (!cancelled) onFail() })
    return () => { cancelled = true }
  }, [bytes, onFail, format])
  if (!html) return <LoadingStatus label="Opening the uploaded file..." />
  return flow || citation ? <FlowWordPage html={html} citation={citation} /> : <iframe className="retained-word" title="Uploaded file" sandbox="" srcDoc={html} />
}

// The sanitized, script-free Word view can size to its contents so it scrolls with the reader.
function FlowWordPage({ html, citation }) {
  const frame = useRef(null), observer = useRef(null)
  const [height, setHeight] = useState(null)
  const [matched, setMatched] = useState(null)
  useEffect(() => () => observer.current?.disconnect(), [])
  const loaded = () => {
    observer.current?.disconnect()
    const body = frame.current?.contentDocument?.body
    if (!body) return
    if (citation) setMatched(Boolean(markCitedText(body,citation.quote)))
    const resize = () => setHeight(Math.ceil(body.getBoundingClientRect().bottom + 26))
    resize()
    observer.current = new ResizeObserver(resize)
    observer.current.observe(body)
  }
  useEffect(() => {
    if (!matched || !height) return
    const element = frame.current, mark = element.contentDocument?.querySelector('[data-citation]'), scroller = element.closest('.cited-file-pages')
    if (mark && scroller) scroller.scrollTop += element.getBoundingClientRect().top + mark.getBoundingClientRect().top - scroller.getBoundingClientRect().top - scroller.clientHeight / 2
  }, [matched,height])
  return <>{citation && <p className="cited-file-status text-sm" role="status">{matched === null ? 'Locating the cited passage…' : matched ? 'Highlighted in the uploaded file' : 'No matching text was found in the original file.'}</p>}
    <iframe ref={frame} className="retained-word retained-word-flow" title="Uploaded file" sandbox="allow-same-origin" srcDoc={html} onLoad={loaded}
      style={{ height: height || 1 }} data-reading-loading={height ? undefined : ''} /></>
}

export function ImagePage({ bytes, type, name, onFail }) {
  const [url, setUrl] = useState('')
  useEffect(() => { const made = URL.createObjectURL(new Blob([bytes], { type })); setUrl(made); return () => URL.revokeObjectURL(made) }, [bytes, type])
  return url ? <img className="retained-image" src={url} alt={name} onError={onFail} /> : <LoadingStatus label="Opening the uploaded file..." />
}

export function TextPage({ bytes, citation }) {
  const text = useMemo(() => new TextDecoder('utf-8').decode(bytes.subarray(0, 400_000)), [bytes])
  const range = citation ? sourceRange(text, citation.quote || '') : null, mark = useRef(null)
  useEffect(() => { scrollToSource(mark.current) }, [bytes,citation])
  return <>{citation && <p className="cited-file-status text-sm" role="status">{range ? 'Highlighted in the uploaded file' : 'No matching text was found in the original file.'}</p>}
    <pre className="retained-text">{range ? <>{text.slice(0,range.start)}<mark ref={mark}>{text.slice(range.start,range.end)}</mark>{text.slice(range.end)}</> : text}</pre></>
}
