import { useCallback, useEffect, useRef, useState } from 'react'
import { activePulseZoneElement, describeDrop, describeTarget, REASONS } from './targets'

const visibleViewport = () => ({
  width: document.documentElement.clientWidth || innerWidth,
  height: document.documentElement.clientHeight || innerHeight,
})

const inPage = node => node && node !== document.body && node !== document.documentElement

/** The part of a control that can be seen: a scrolling or clipping box around it cuts off the rest. */
const shown = (element, rect) => {
  let { left, top, right, bottom } = rect
  let position = getComputedStyle(element).position
  for (let node = element.parentElement; inPage(node) && position !== 'fixed'; node = node.parentElement) {
    const style = getComputedStyle(node)
    if (position === 'absolute' && style.position === 'static') continue
    position = style.position
    if (style.overflowX === 'visible' && style.overflowY === 'visible') continue
    const box = node.getBoundingClientRect()
    left = Math.max(left, box.left); top = Math.max(top, box.top); right = Math.min(right, box.right); bottom = Math.min(bottom, box.bottom)
  }
  return { left, top, right, bottom }
}

/**
 * A control that can be scrolled out from under the dock never moves it, or the dock would jump while the
 * page scrolls. Only one pinned to the screen, or on a page that cannot scroll that far, does.
 */
const pinned = (element, reach) => {
  let stuck = false
  for (let node = element; inPage(node); node = node.parentElement) {
    const style = getComputedStyle(node)
    if (node !== element && style.overflowY !== 'visible') {
      // A sticky bar holds its place only inside this box, so the box decides whether it can be moved.
      if (!stuck && /auto|scroll/.test(style.overflowY) && node.scrollHeight - node.clientHeight >= reach) return false
      stuck = false
    }
    if (style.position === 'fixed') return true
    if (style.position === 'sticky') stuck = true
  }
  return stuck || document.documentElement.scrollHeight - document.documentElement.clientHeight < reach
}

export default function usePulseInteraction({ dockRef, role, onTarget, onToggle }) {
  const [dragging, setDragging] = useState(false), [hovered, setHovered] = useState(null), [notice, setNotice] = useState(''), [rejection, setRejection] = useState('')
  const pointer = useRef(null), suppressClick = useRef(0), frame = useRef(0), targetRef = useRef(null), perched = useRef(null), rejectTimer = useRef(0), activeOverlay = useRef(null)
  const callbacks = useRef({ onTarget, onToggle, role }); callbacks.current = { onTarget, onToggle, role }
  const reset = useCallback(() => {
    perched.current = null
    const dock = dockRef.current
    if (!dock) return
    dock.classList.remove('is-perched')
    for (const key of ['left', 'top', 'right', 'bottom']) dock.style[key] = ''
    dock.style.setProperty('--drag-tilt', '0deg')
  }, [dockRef])
  /** Places Pulse beside the component it is helping with and keeps it there while the page scrolls. */
  const perch = useCallback(element => {
    perched.current = element
    const dock = dockRef.current
    if (!dock || !element?.isConnected) return
    const r = element.getBoundingClientRect(), w = dock.offsetWidth, h = dock.offsetHeight, viewport = visibleViewport()
    const left = r.right + 10 + w < viewport.width ? r.right + 10 : r.left - w - 10 > 0 ? r.left - w - 10 : Math.max(8, r.right - w - 6)
    dock.classList.add('is-perched')
    dock.style.left = `${Math.round(Math.max(8, Math.min(viewport.width - w - 8, left)))}px`
    dock.style.top = `${Math.round(Math.max(8, Math.min(viewport.height - h - 8, r.top - 6)))}px`
    dock.style.right = 'auto'; dock.style.bottom = 'auto'
  }, [dockRef])
  /** Measures the CSS home slot (bottom-right) without leaving inline coordinates behind. */
  const homeRect = dock => {
    const keys = ['left', 'top', 'right', 'bottom'], saved = keys.map(key => dock.style[key])
    for (const key of keys) dock.style[key] = ''
    const rect = dock.getBoundingClientRect()
    keys.forEach((key, index) => { dock.style[key] = saved[index] })
    return rect
  }
  const placeDock = (dock, x, y) => {
    const next = { left: `${x}px`, top: `${y}px`, right: 'auto', bottom: 'auto' }
    if (Object.entries(next).every(([key, value]) => dock.style[key] === value)) return
    for (const [key, value] of Object.entries(next)) dock.style[key] = value
  }
  /**
   * Keeps the launcher in its bottom-right home slot, moving it only while a
   * control that cannot be scrolled away covers that slot (or a focused perch),
   * and restoring the CSS position as soon as the slot is clear again.
   */
  const avoidControls = useCallback(() => {
    const dock = dockRef.current
    if (!dock || pointer.current || (matchMedia('(hover: hover)').matches && dock.matches(':hover')) || !dock.offsetWidth || !dock.offsetHeight) return
    const current = dock.getBoundingClientRect(), width = current.width, height = current.height
    const viewport = visibleViewport()
    // Controls behind the top modal cannot be reached. Avoiding them can move
    // Pulse over the dialog's own text, so measure only the active surface.
    const overlay = [...document.querySelectorAll('.overlay-backdrop')].at(-1)
    // A keyboard-scrollable region is a surface. Only its actual controls can
    // block the launcher, even when the region itself is in the tab order.
    const controls = Array.from(document.querySelectorAll(
      'button:not(:disabled):not([aria-disabled="true"]),a[href],input:not([type="hidden"]):not(:disabled),select:not(:disabled),textarea:not(:disabled),summary,' +
      ':is([role="button"],[role="link"],[role="tab"],[role="menuitem"],[role="checkbox"],[role="radio"],[role="switch"],' +
      '[role="combobox"],[role="option"],[role="slider"],[role="spinbutton"],[contenteditable="true"]):not([aria-disabled="true"])'
    ))
      .filter(element => !dock.contains(element) && !element.closest('[aria-hidden="true"]'))
      .filter(element => !overlay || element.closest('.overlay-backdrop') === overlay)
      .map(element => ({ element, rect: element.getBoundingClientRect(), style: getComputedStyle(element) }))
      .filter(({ rect, style }) => rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.right > 0 && rect.top < viewport.height && rect.left < viewport.width && style.display !== 'none' && style.visibility !== 'hidden' && style.pointerEvents !== 'none')
    const covers = (rect, x, y) => rect.right > x && rect.left < x + width && rect.bottom > y && rect.top < y + height && rect.right > rect.left && rect.bottom > rect.top
    const overlaps = (x, y) => controls.some(({ element, rect }) => covers(rect, x, y) && covers(shown(element, rect), x, y) && pinned(element, height + 20))
    const isPerched = Boolean(perched.current || dock.classList.contains('is-perched'))
    const displaced = Boolean(dock.style.left || dock.style.top || dock.style.right || dock.style.bottom)
    const home = isPerched || !displaced ? current : homeRect(dock)
    const outOfBounds = home.left < 0 || home.top < 0 || home.right > viewport.width || home.bottom > viewport.height
    const blocked = outOfBounds || overlaps(home.left, home.top)
    if (!blocked) {
      if (!isPerched && displaced) reset()
      return
    }
    const maxX = Math.max(8, viewport.width - width - 8), maxY = Math.max(8, viewport.height - height - 8)
    const clamp = (value, max) => Math.max(8, Math.min(max, value))
    const xs = [...new Set([clamp(home.left, maxX), 8, maxX, Math.round((8 + maxX) / 2)])]
    const ys = [...new Set([clamp(home.top, maxY), maxY, 8, ...Array.from({ length: Math.ceil(maxY / (height + 12)) }, (_, index) => Math.max(8, Math.round(maxY - (index + 1) * (height + 12))) )])]
    const candidates = xs.flatMap(x => ys.map(y => ({ x, y, distance: Math.hypot(x - home.left, y - home.top) }))).sort((a, b) => a.distance - b.distance)
    const clear = candidates.find(({ x, y }) => !overlaps(x, y))
    if (!clear) return
    placeDock(dock, clear.x, clear.y)
  }, [dockRef, reset])
  useEffect(() => {
    const follow = () => { if (!perched.current || pointer.current) return; cancelAnimationFrame(frame.current); frame.current = requestAnimationFrame(() => perched.current?.isConnected ? perch(perched.current) : reset()) }
    window.addEventListener('resize', follow); window.addEventListener('scroll', follow, true)
    return () => { window.removeEventListener('resize', follow); window.removeEventListener('scroll', follow, true); cancelAnimationFrame(frame.current); clearTimeout(rejectTimer.current) }
  }, [perch, reset])
  useEffect(() => {
    let scheduled = 0
    const check = () => {
      const overlay = [...document.querySelectorAll('.overlay-backdrop')].at(-1) || null
      // A launcher position chosen for the page can land over a modal's close
      // button. New modal layers reserve a safe dock area at the viewport edge.
      if (overlay !== activeOverlay.current) {
        activeOverlay.current = overlay
        if (overlay && !pointer.current) reset()
      }
      // A fullscreen reader or class panel can cover the old help target. Drop
      // that page-relative perch before measuring the dock against the modal.
      if (document.querySelector('.page-modal-overlay-fullscreen') && perched.current) reset()
      cancelAnimationFrame(scheduled); scheduled = requestAnimationFrame(avoidControls)
    }
    const observer = new MutationObserver(mutations => {
      if (mutations.some(mutation => !dockRef.current?.contains(mutation.target))) check()
    })
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['disabled', 'aria-disabled', 'hidden', 'class', 'style'] })
    window.addEventListener('resize', check)
    window.addEventListener('scroll', check, true)
    check()
    return () => { observer.disconnect(); window.removeEventListener('resize', check); window.removeEventListener('scroll', check, true); cancelAnimationFrame(scheduled) }
  }, [avoidControls, dockRef, reset])
  useEffect(() => {
    const keyboard = event => {
      if (event.altKey && event.key.toLowerCase() === 'p') {
        event.preventDefault()
        const target = describeTarget(document.activeElement, callbacks.current.role) || describeTarget(activePulseZoneElement(), callbacks.current.role)
        if (target) callbacks.current.onTarget(target)
        else callbacks.current.onToggle()
      }
      if (event.key === 'Escape' && pointer.current) { pointer.current = null; setDragging(false); setHovered(null); reset() }
    }
    document.addEventListener('keydown', keyboard)
    return () => document.removeEventListener('keydown', keyboard)
  }, [reset])
  function resolve(x, y) {
    for (const element of document.elementsFromPoint(x, y)) {
      const result = describeDrop(element, callbacks.current.role)
      // Only our own overlay is transparent to hit-testing. Never target content
      // behind the top bar, a dialog backdrop or another foreground surface.
      if (result.reason !== 'self') return result
    }
    return { reason: 'outside' }
  }
  function reject(result) {
    const message = result.reason === 'role' ? REASONS.role(result.area) : REASONS[result.reason] || REASONS.outside
    setRejection(message); setNotice(message)
    dockRef.current?.classList.add('is-rejected')
    clearTimeout(rejectTimer.current)
    rejectTimer.current = setTimeout(() => { setRejection(''); dockRef.current?.classList.remove('is-rejected') }, 2600)
    reset()
  }
  return {
    dragging, hovered, notice, rejection, reset, perch,
    handlers: {
      onPointerDown(event) {
        if (event.button !== 0) return
        const rect = event.currentTarget.getBoundingClientRect()
        pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY, offsetX: event.clientX - rect.left, offsetY: event.clientY - rect.top, moved: false }
        event.currentTarget.setPointerCapture(event.pointerId)
      },
      onPointerMove(event) {
        const current = pointer.current
        if (!current || current.id !== event.pointerId) return
        if (!current.moved && Math.hypot(event.clientX - current.x, event.clientY - current.y) < 8) return
        if (!current.moved) { current.moved = true; perched.current = null; dockRef.current?.classList.remove('is-perched'); setDragging(true); setRejection(''); setNotice('Drop Pulse on the part you want help with.') }
        const { clientX: x, clientY: y } = event
        cancelAnimationFrame(frame.current)
        frame.current = requestAnimationFrame(() => {
          const dock = dockRef.current
          if (!dock || !pointer.current) return
          const viewport = visibleViewport()
          dock.style.left = `${Math.max(8, Math.min(viewport.width - dock.offsetWidth - 8, x - current.offsetX))}px`
          dock.style.top = `${Math.max(8, Math.min(viewport.height - dock.offsetHeight - 8, y - current.offsetY))}px`
          dock.style.right = 'auto'; dock.style.bottom = 'auto'
          dock.style.setProperty('--drag-tilt', `${Math.max(-12, Math.min(12, (x - current.x) / 15))}deg`)
          // Pulse's own elements under the pointer are skipped; the first page component wins.
          const target = resolve(x, y).target || null
          if (target?.element !== targetRef.current?.element) { targetRef.current = target; setHovered(target) }
        })
      },
      onPointerUp(event) {
        const current = pointer.current
        if (!current || current.id !== event.pointerId) return
        pointer.current = null; cancelAnimationFrame(frame.current)
        if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
        setDragging(false); setHovered(null); targetRef.current = null
        if (current.moved) {
          suppressClick.current = Date.now() + 600
          dockRef.current?.style.setProperty('--drag-tilt', '0deg')
          const result = resolve(event.clientX, event.clientY)
          if (result.target) { setNotice(`Guidance for ${result.target.label}`); callbacks.current.onTarget(result.target); perch(result.target.element) }
          else reject(result)
        }
      },
      onPointerCancel() { pointer.current = null; cancelAnimationFrame(frame.current); setDragging(false); setHovered(null); reset(); suppressClick.current = Date.now() + 600 },
      onPointerLeave() { if (matchMedia('(hover: hover)').matches) requestAnimationFrame(avoidControls) },
      onClick() {
        if (Date.now() <= suppressClick.current) return
        callbacks.current.onToggle()
      },
    },
  }
}

export function FocusSpotlight({ target, dragging = false }) {
  const [rect, setRect] = useState(null)
  useEffect(() => {
    if (!target?.element) { setRect(null); return }
    let frame = 0
    const update = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => { if (!target.element.isConnected) { setRect(null); return }; const r = target.element.getBoundingClientRect(), viewport = visibleViewport(), left = Math.max(4, Math.min(viewport.width - 4, r.left - 5)), top = Math.max(4, Math.min(viewport.height - 4, r.top - 5)); setRect({ left, top, width: Math.max(0, Math.min(viewport.width - left - 4, r.width + 10)), height: Math.max(0, Math.min(viewport.height - top - 4, r.height + 10)) }) }) }
    const observer = new ResizeObserver(update); observer.observe(target.element)
    update(); window.addEventListener('scroll', update, true); window.addEventListener('resize', update)
    return () => { observer.disconnect(); cancelAnimationFrame(frame); window.removeEventListener('scroll', update, true); window.removeEventListener('resize', update) }
  }, [target])
  return rect ? <div data-pulse-ui="spotlight" aria-hidden="true" className={`pulse-spotlight ${dragging ? 'is-dragging' : ''}`} style={rect} /> : null
}

export function DwellHelp({ role, disabled, onTarget }) {
  const [target, setTarget] = useState(null)
  useEffect(() => {
    let timer
    const hover = event => {
      if (event.target.closest('[data-pulse-ui]')) return
      clearTimeout(timer); setTarget(null)
      if (disabled || event.pointerType === 'touch') return
      const next = describeTarget(event.target, role)
      if (next && next.element !== next.zoneElement) timer = setTimeout(() => setTarget(next), 1100)
    }
    const clear = () => { clearTimeout(timer); setTarget(null) }
    document.addEventListener('pointerover', hover); window.addEventListener('scroll', clear, true)
    return () => { clearTimeout(timer); document.removeEventListener('pointerover', hover); window.removeEventListener('scroll', clear, true) }
  }, [role, disabled])
  if (!target || disabled || !target.element.isConnected) return null
  const rect = target.element.getBoundingClientRect()
  const viewport = visibleViewport()
  return <button data-pulse-ui="dwell" className="pulse-dwell-help" style={{ left: Math.max(8, Math.min(viewport.width - 160, rect.right - 135)), top: Math.max(8, Math.min(Math.max(8, viewport.height - 48), rect.top - 30)) }} onClick={() => { onTarget(target); setTarget(null) }}>Ask Pulse about this</button>
}
