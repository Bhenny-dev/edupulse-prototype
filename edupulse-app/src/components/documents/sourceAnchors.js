const words = text => [...text.matchAll(/[\p{L}\p{N}\p{M}]+/gu)]
const normalize = text => text.normalize('NFKD').toLowerCase()

/** Map a source quotation back to its original text offsets through line breaks and PDF ligatures. */
export function sourceRange(text, quote) {
  const tokens = words(text)
  const wanted = words(quote).map(word => normalize(word[0]))
  if (wanted.length < 2) return null
  const found = tokens.map(word => normalize(word[0])).findIndex((token, index, all) =>
    token === wanted[0] && wanted.every((word, offset) => word === all[index + offset]))
  if (found < 0) return null
  const last = tokens[found + wanted.length - 1]
  return { start: tokens[found].index, end: last.index + last[0].length }
}

export function markCitedText(root, quote) {
  const doc = root.ownerDocument, walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let text = '', first
  const nodes = []
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const start = text.length
    text += node.data + ' '
    nodes.push({ node, start, end: text.length - 1 })
  }
  const range = sourceRange(text, quote || '')
  if (!range) return null
  for (const {node, start, end} of nodes.filter(item => item.end > range.start && item.start < range.end)) {
    const selection = doc.createRange()
    selection.setStart(node,Math.max(0,range.start-start)); selection.setEnd(node,Math.min(end,range.end)-start)
    const mark = doc.createElement('mark')
    mark.dataset.citation = ''
    selection.surroundContents(mark)
    first ??= mark
  }
  return first
}

export function scrollToSource(element) {
  const scroller = element?.closest('.cited-file-pages')
  if (!scroller) return
  const target = element.getBoundingClientRect(), container = scroller.getBoundingClientRect()
  scroller.scrollTop += target.top - container.top - Math.max(8, (scroller.clientHeight - target.height) / 2)
}
