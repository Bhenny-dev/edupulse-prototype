import { useCallback, useEffect, useRef, useState } from 'react'
import { useToast } from '../../context/ToastContext'
import { aiSessionVersion, readSyllabusReferences } from '../../lib/aiClient'
import { collectSyllabusReferences, referenceReport } from '../../lib/rag/syllabusReferences'

/** Opens the class's references panel and goes to it. False while the page has not drawn it yet. */
export function showReferences() {
  const section = document.querySelector('.instructor-source-section'), panel = section?.querySelector('.syllabus-sources')
  if (!section) return false
  if (panel) panel.open = true
  section.scrollIntoView({ block: 'start' })
  return true
}

/** Reads a saved syllabus's references after its upload and keeps what the page shows about it.
 * Leaving the page stops the reading. The syllabus stays saved whatever happens here, and no AI request is made. */
export default function useReferenceReading() {
  const { addToast } = useToast()
  const [reading, setReading] = useState(null), running = useRef(null)
  useEffect(() => () => running.current?.abort(), [])
  const readReferences = useCallback(async syllabus => {
    running.current?.abort()
    const controller = running.current = new AbortController(), id = syllabus.id
    try {
      const references = collectSyllabusReferences(syllabus)
      if (!references.length) return setReading(null)
      setReading({ id, state: 'reading', total: references.length, done: 0 })
      const sources = await readSyllabusReferences({ syllabus, references, signal: controller.signal, onProgress: ({ done, total }) => setReading({ id, state: 'reading', total, done }) })
      window.dispatchEvent(new CustomEvent('edupulse-sources-updated', { detail: { sources, sessionVersion: aiSessionVersion() } }))
      setReading({ id, state: 'done', report: referenceReport(sources) })
    } catch (failure) {
      const stopped = 'Reading stopped. Open references to continue.'
      if (controller.signal.aborted) return addToast(stopped, 'info')
      setReading({ id, state: 'stopped', message: `${stopped} ${failure.message}` })
    }
  }, [addToast])
  return { reading, readReferences }
}
