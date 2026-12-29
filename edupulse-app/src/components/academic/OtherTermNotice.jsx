import { CalendarDays } from 'lucide-react'
import { CURRENT_LOAD_TERM, NEXT_LOAD_TERM, recordsForLoadTerm } from '../../utils/loadTerms'
import useAcademicTerm from './useAcademicTerm'

/** Home lists the classes of one semester. This names the classes of the other open semester, so they are never missed.
 * `data` holds every term; `count` returns how many classes the given term's records show. */
export default function OtherTermNotice({ data, count }) {
  const { term, select } = useAcademicTerm()
  if (term === 'all') return null
  return [CURRENT_LOAD_TERM, NEXT_LOAD_TERM].filter(other => other !== term).map(other => {
    const classes = count(recordsForLoadTerm(data, other), other)
    if (!classes) return null
    const [year, semester] = other.split('|')
    return <p key={other} role="status" className="other-term-notice"><CalendarDays size={16} aria-hidden="true" />
      <span>You also have {classes} {classes === 1 ? 'class' : 'classes'} in {semester} · AY {year.replace('-', '–')}.</span>
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => select(other)}>{classes === 1 ? 'Show it' : 'Show them'}</button></p>
  })
}
