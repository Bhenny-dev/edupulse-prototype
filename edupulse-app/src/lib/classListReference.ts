import { readGrid } from '../components/academic/eduSuiteImport'
import { readClassListReport } from '../utils/classListReport'

/** A registrar class list (.xls) dropped in Pulse is read on this device, cell by cell, and never sent to the
 *  extractor. Its rows stay tab-separated so any other table still reads as a class list. */
export async function readClassListReference(file: File, onProgress: (message: string) => void) {
  onProgress('Reading the class list…')
  const grid = await readGrid(file), text = grid.map(row => row.join('\t')).join('\n')
  if (!text.trim()) throw new Error('This workbook has no readable rows.')
  const classList = readClassListReport(grid) || undefined
  return { title: file.name.slice(0, 160), text: text.slice(0, 150000), fileName: file.name.slice(-255), kind: 'xls', sourceType: 'csv', raw: text.slice(0, 400000), classList }
}
