import { pdfLines, pdfPathBoxes, readCourseInformation, readCourseDetails, readRuledOutline, readRuledPolicies, readInstitutionalContext } from './pdfTableLayout'
import { readTeachingLoadLayouts } from './teachingLoad'
/** Keep PDF lines and table columns instead of joining the whole page into one paragraph.
 * @param {File} file @param {(message: string) => void} [onProgress]
 */
export async function readPdfSyllabus(file, onProgress = () => {}) {
  const { getDocumentProxy, getResolvedPDFJS } = await import('unpdf')
  const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()), { verbosity: 0 })
  const pages = [], layouts = []
  const { OPS } = await getResolvedPDFJS()
  try {
    if (pdf.numPages > 60) throw new Error('Split syllabi longer than 60 pages before importing.')
    for (let number = 1; number <= pdf.numPages; number++) {
      onProgress(`Reading PDF page ${number} of ${pdf.numPages}…`)
      const page = await pdf.getPage(number)
      const content = await page.getTextContent(), operators = await page.getOperatorList()
      const boxes = pdfPathBoxes(operators, OPS)
      const edges = boxes.filter(box => box[2]-box[0] < 2 && box[3]-box[1] > 4)
      const rules = boxes.filter(box => box[3]-box[1] < 2 && box[2]-box[0] > 4)
      const items = content.items.filter(item => 'str' in item)
      layouts.push({ number, items, edges, rules })
      pages.push(pdfLines(items).filter(line => !/COURSE SYLLABUS.*\bPAGE\s*\d|CIT.*College of Information Technology/i.test(line.text)).map(line=>line.text).join('\n'))
    }
  } finally { await pdf.loadingTask.destroy() }
  const unreadablePages = pages.flatMap((text, index) => text.trim().length < 20 ? [index + 1] : [])
  const text = pages.join('\n')
  if (text.trim().length < 20) throw new Error('This PDF has no selectable text. Use a searchable PDF, DOCX, or text file instead.')
  if (text.length > 2_000_000) throw new Error('The extracted document is too large.')
  const table = readRuledOutline(layouts)
  if (unreadablePages.length) table.warnings.push(`Pages ${unreadablePages.join(', ')} have no selectable text and were not read. Check the original before using this outline; a searchable copy is recommended.`)
  const teachingLoad = readTeachingLoadLayouts(layouts)
  if (teachingLoad && unreadablePages.length) teachingLoad.warnings.push(`Pages ${unreadablePages.join(', ')} have no selectable text. Compare the extracted rows with the original before confirming the import.`)
  return { text, unreadablePages, teachingLoad, ...table, courseInformation:readCourseInformation(layouts), courseDetails:readCourseDetails(layouts), policies: readRuledPolicies(layouts), institutionalContext: readInstitutionalContext(layouts) }
}
