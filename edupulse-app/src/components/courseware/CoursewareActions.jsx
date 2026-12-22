import { useId, useLayoutEffect, useRef, useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Ellipsis } from 'lucide-react'
import './courseware.css'

export default function CoursewareActions({ label, actions, disabled = false, open: controlledOpen, onOpenChange }) {
  const id = useId()
  const trigger = useRef(null), menu = useRef(null)
  const [localOpen, setLocalOpen] = useState(false)
  const open=(controlledOpen??localOpen)&&!disabled,setOpen=onOpenChange||setLocalOpen
  const [position, setPosition] = useState({ top: 0, left: 0 })
  const close = (restoreFocus = true) => { setOpen(false); if (restoreFocus) trigger.current?.focus({ preventScroll: true }) }
  useLayoutEffect(() => {
    if (!open) return
    // Restored menus may belong to a card below the current scroll position.
    const anchor=trigger.current?.getBoundingClientRect()
    if(anchor&&(anchor.top<0||anchor.bottom>innerHeight))trigger.current.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})
    const updatePosition = () => {
      const anchor = trigger.current.getBoundingClientRect(), box = menu.current.getBoundingClientRect()
      const left = Math.max(12, Math.min(anchor.right - box.width, innerWidth - box.width - 12))
      const preferredTop = anchor.bottom + box.height + 8 <= innerHeight ? anchor.bottom + 4 : anchor.top - box.height - 4
      const top = Math.max(12, Math.min(preferredTop, innerHeight - box.height - 12))
      setPosition(previous => previous.left === left && previous.top === top ? previous : { left, top })
    }
    updatePosition()
    const focusMenu=()=>{
      // A late retry is only for a parent modal restoring its own focus. Do not
      // move focus after the user has already selected another menu item.
      if(menu.current?.contains(document.activeElement))return
      menu.current?.querySelector('button:not(:disabled)')?.focus({ preventScroll: true })
    }
    focusMenu()
    // A restored parent dialog sets its own focus after child layout effects.
    const frame=requestAnimationFrame(()=>{updatePosition();focusMenu()})
    const restoredFocus=window.setTimeout(focusMenu,50)
    window.addEventListener('scroll', updatePosition, true)
    return () => {cancelAnimationFrame(frame);window.clearTimeout(restoredFocus);window.removeEventListener('scroll', updatePosition, true)}
  }, [open])
  useEffect(() => {
    if (!open) return
    const dismiss = event => { if (!menu.current?.contains(event.target) && !trigger.current?.contains(event.target)) setOpen(false) }
    const dismissOnKeyboard = event => {
      if (!menu.current?.contains(event.target)) return
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopImmediatePropagation()
        setOpen(false)
        trigger.current?.focus({ preventScroll: true })
      } else if (event.key === 'Tab') {
        setOpen(false)
        trigger.current?.focus({ preventScroll: true })
      }
    }
    const reposition = () => setOpen(false)
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', dismissOnKeyboard, true)
    window.addEventListener('resize', reposition)
    return () => { document.removeEventListener('pointerdown', dismiss); document.removeEventListener('keydown', dismissOnKeyboard, true); window.removeEventListener('resize', reposition) }
  }, [open,setOpen])
  const onKeyDown = event => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); return }
    if (event.key === 'Tab') { close(); return }
    const buttons = [...menu.current.querySelectorAll('button:not(:disabled)')]
    const index = buttons.indexOf(document.activeElement)
    const next = { ArrowDown: (index + 1) % buttons.length, ArrowUp: (index - 1 + buttons.length) % buttons.length, Home: 0, End: buttons.length - 1 }[event.key]
    if (next !== undefined) { event.preventDefault(); buttons[next]?.focus() }
  }
  return <>
    <button ref={trigger} type="button" className="btn btn-ghost cw-more" aria-label={label} title={label} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined} disabled={disabled} onClick={() => setOpen(value => !value)} onKeyDown={event => { if (open && event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close() } else if (open && event.key === 'Tab') setOpen(false); else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); setOpen(true) } }}><Ellipsis size={20} aria-hidden="true" /></button>
    {open && createPortal(<div ref={menu} id={id} role="menu" aria-label={label} className="cw-actions-menu" style={position} onKeyDown={onKeyDown}>
      {actions.map(({ label: actionLabel, icon: Icon, onSelect, disabled: unavailable }) => <button type="button" role="menuitem" tabIndex={-1} key={actionLabel} disabled={unavailable} onClick={() => { close(); onSelect() }}>{Icon && <Icon size={16} aria-hidden="true" />}<span>{actionLabel}</span></button>)}
    </div>, document.body)}
  </>
}
