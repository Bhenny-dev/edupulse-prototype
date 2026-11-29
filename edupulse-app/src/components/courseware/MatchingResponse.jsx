import { useId, useLayoutEffect, useRef, useState } from 'react'
import CoursewareText from './CoursewareText'
import './matching-response.css'

export default function MatchingResponse({ prompt, links, onAnswer, disabled }) {
  const hint = useId(), board = useRef(null), connectors = useRef(null)
  const [selected, setSelected] = useState(null)
  const [points, setPoints] = useState({})
  const { questions, answers } = prompt
  const active = disabled ? null : selected

  useLayoutEffect(() => {
    const grid = board.current
    const nodes = [...grid.querySelectorAll('[data-matching-node]')]
    const measure = () => {
      const screen = connectors.current?.getScreenCTM()?.inverse()
      if (!screen) return
      setPoints(Object.fromEntries(nodes.map(node => {
        const rect = node.getBoundingClientRect()
        const point = new DOMPoint(rect.left + rect.width / 2, rect.top + rect.height / 2).matrixTransform(screen)
        return [node.dataset.matchingNode, { x: point.x, y: point.y }]
      })))
    }
    const observer = new ResizeObserver(measure)
    observer.observe(grid)
    nodes.forEach(node => observer.observe(node.parentElement))
    measure()
    return () => observer.disconnect()
  }, [questions, answers])

  function connect(option) {
    if (!active) return
    const next = new Map(links)
    if (next.get(active) === option) next.delete(active)
    else next.set(active, option)
    setSelected(null)
    onAnswer(questions.filter(item => next.has(item.id)).map(({ id }) => `${id}-${next.get(id)}`).join('\n'))
  }

  return <div className="matching-response" role="group" aria-label="Matching pairs" aria-describedby={disabled ? undefined : hint}>
    {!disabled && <p id={hint} className="text-sm text-muted">Select a question, then an answer. Select the same pair again to remove its link.</p>}
    <div className="matching-board" ref={board}>
      <div className="matching-column">
        <strong>Questions</strong>
        {questions.map(({ id, text }) => <button key={id} type="button" className="matching-item"
          aria-label={`Question ${id}: ${text}`} aria-description={links.has(id) ? `Linked to answer ${links.get(id)}` : undefined}
          aria-pressed={active === id} disabled={disabled} data-linked={links.has(id)}
          onClick={() => setSelected(current => current === id ? null : id)}>
          <span className="matching-label">{id}.</span> <CoursewareText inline allowLinks={false}>{text}</CoursewareText>
          <span className="matching-node" data-matching-node={id} aria-hidden="true" />
        </button>)}
      </div>
      <div className="matching-column matching-answers">
        <strong>Answers</strong>
        {answers.map(({ id, text }) => {
          const linked = questions.filter(item => links.get(item.id) === id).map(item => item.id)
          return <button key={id} type="button" className="matching-item" aria-label={`Answer ${id}: ${text}`}
            aria-description={linked.length ? `Linked to ${linked.length === 1 ? 'question' : 'questions'} ${linked.join(', ')}` : undefined}
            disabled={disabled} data-linked={linked.length > 0} onClick={() => connect(id)}>
            <span className="matching-node" data-matching-node={id} aria-hidden="true" />
            <span className="matching-label">{id}.</span> <CoursewareText inline allowLinks={false}>{text}</CoursewareText>
          </button>
        })}
      </div>
      <svg ref={connectors} className="matching-links" aria-hidden="true">
        {[...links].map(([question, answer]) => {
          const from = points[question], to = points[answer]
          if (!from || !to) return null
          const mid = (from.x + to.x) / 2
          return <path key={question} d={`M ${from.x} ${from.y} C ${mid} ${from.y} ${mid} ${to.y} ${to.x} ${to.y}`} />
        })}
      </svg>
    </div>
    <p className="matching-progress text-sm text-muted" aria-live="polite">
      {links.size} of {questions.length} linked{active && ` · Question ${active} selected`} · Instructor marked
    </p>
  </div>
}
