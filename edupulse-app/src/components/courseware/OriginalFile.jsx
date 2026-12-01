import { useCallback, useEffect, useState } from 'react'
import { LoadingStatus } from '../ui/LoadingFeedback'
import { teachingFileBytes, teachingFileKind, teachingImageType } from '../../utils/teachingFiles'
import { ImagePage, PdfPages, TextPage, WordPages } from '../documents/FilePages'
import SlidePages from '../documents/SlidePages'

export default function OriginalFile({ file, flow }) {
  const [result, setResult] = useState(null)
  const kind = teachingFileKind(file), path = file.path, name = file.name
  useEffect(() => {
    if (!kind) return
    const controller = new AbortController()
    void (async () => {
      const bytes = await teachingFileBytes(path, controller.signal)
      const rows = kind === 'workbook'
        ? await (await import('../academic/eduSuiteImport')).readGrid(new File([bytes], name))
        : null
      if (!controller.signal.aborted) setResult({ bytes, rows })
    })().catch(() => { if (!controller.signal.aborted) setResult({ failed: true }) })
    return () => controller.abort()
  }, [path, name, kind])
  const fail = useCallback(() => setResult({ failed: true }), [])
  if (!kind || result?.failed) return <p className="retained-viewer-error">A preview is unavailable for this file. Download the original to open it.</p>
  if (!result) return <LoadingStatus label={`Opening ${name}...`} />
  const { bytes, rows } = result
  if (kind === 'pdf') return <PdfPages bytes={bytes} onFail={fail} />
  if (kind === 'pptx') return <SlidePages bytes={bytes} onFail={fail} />
  if (kind === 'docx') return <WordPages bytes={bytes} onFail={fail} flow={flow} />
  if (kind === 'image') return <ImagePage bytes={bytes} type={teachingImageType(file)} name={name} onFail={fail} />
  if (kind === 'workbook') return <div className="class-result-scroll" role="region" aria-label={`First worksheet of ${name}`} tabIndex={0}>
    <table className="class-result-table"><caption>First worksheet</caption><tbody>
      {rows.slice(0, 500).map((row, index) => <tr key={index}>{row.slice(0, 100).map((cell, column) => <td key={column}>{cell}</td>)}</tr>)}
    </tbody></table>
    {(rows.length > 500 || rows.some(row => row.length > 100)) && <p>Showing up to 500 rows and 100 columns. Download the workbook to see all cells.</p>}
  </div>
  return <TextPage bytes={bytes} />
}
