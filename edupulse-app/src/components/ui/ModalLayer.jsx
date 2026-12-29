import { createContext, useContext, useLayoutEffect, useRef } from 'react'
const ModalDepth=createContext(0)
import { createPortal } from 'react-dom'

const focusableSelector='button, input, select, textarea, a[href], details > summary:first-child, [tabindex="0"]'
const canReceiveFocus=element=>element?.isConnected&&!element.disabled&&element.getAttribute('tabindex')!=='-1'&&element.getClientRects().length&&getComputedStyle(element).visibility!=='hidden'&&!element.closest('[inert],[aria-hidden="true"]')
const focusFirst=elements=>{
  for(const element of elements){
    if(!canReceiveFocus(element))continue
    element.focus({preventScroll:true})
    if(document.activeElement===element)return true
  }
  return false
}

// Portals keep nested dialogs out of transformed/scrolling parent containers.
// Pulse stays available beside the current dialog; only the top dialog handles Escape.
export default function ModalLayer({ children, onClick, onDismiss = onClick, className = 'overlay-backdrop', returnFocusKey: requestedReturnKey, ...props }) {
  const depth=useContext(ModalDepth)
  const ref = useRef(null)
  const origin = useRef(null)
  const closeHandler = useRef(onDismiss)
  const requestedReturnKeyRef = useRef(requestedReturnKey)
  useLayoutEffect(() => { closeHandler.current = onDismiss })
  useLayoutEffect(() => { requestedReturnKeyRef.current = requestedReturnKey }, [requestedReturnKey])
  useLayoutEffect(() => {
    const previous = document.activeElement
    const returnKey = requestedReturnKeyRef.current || previous?.getAttribute?.('data-focus-return')
    // Portals can mount child-first on reload. Keep the logical child above its
    // restored parent before choosing focus or the active Escape handler.
    const layers=[...document.querySelectorAll('.overlay-backdrop[data-modal-depth]')]
    const ordered=[...layers].sort((a,b)=>Number(a.dataset.modalDepth)-Number(b.dataset.modalDepth))
    if(ordered.some((layer,index)=>layer!==layers[index]))for(const layer of ordered)document.body.appendChild(layer)
    const content = ref.current?.querySelector('.modal-content') || ref.current?.firstElementChild
    content?.setAttribute('data-pulse-zone', origin.current?.closest('[data-pulse-zone]')?.getAttribute('data-pulse-zone') || 'general')
    const isTop = () => [...document.querySelectorAll('.overlay-backdrop')].at(-1) === ref.current
    const escape = event => {
      // A portaled action menu handles its own Escape/Tab before focus returns to its trigger.
      if (event.target.closest?.('[role="menu"]')) return
      // The fullscreen office owns its own focus and Escape handling.
      if (document.querySelector('[data-pulse-ui="office"]')) return
      if (event.key === 'Tab' && isTop()) {
        const surfaces = document.querySelector('.page-modal-overlay-fullscreen')
          ? [ref.current]
          : [ref.current, document.querySelector('[data-pulse-ui="panel"]'), document.querySelector('[data-pulse-ui="mascot"]')].filter(Boolean)
        const controls = surfaces.flatMap(surface => [surface, ...surface.querySelectorAll(focusableSelector)]).filter(element => element.matches(focusableSelector) && canReceiveFocus(element))
        const index = controls.indexOf(document.activeElement)
        if (controls.length) {
          event.preventDefault(); event.stopImmediatePropagation()
          const next = index < 0 ? event.shiftKey ? controls.length - 1 : 0 : (index + (event.shiftKey ? -1 : 1) + controls.length) % controls.length
          controls[next].focus()
        }
      }
      if (event.key !== 'Escape' || !isTop() || event.target.closest?.('[data-pulse-ui="panel"]')) return
      event.preventDefault(); event.stopImmediatePropagation()
      if (closeHandler.current) closeHandler.current(event)
      else ref.current?.querySelector('.modal-close')?.click()
    }
    if(isTop()){
      const restoredMenu=[...document.querySelectorAll('.cw-actions-menu')].find(menu=>menu.querySelector('button:not(:disabled)'))
      if(restoredMenu)restoredMenu.querySelector('button:not(:disabled)')?.focus({preventScroll:true})
      else focusFirst(ref.current?.querySelectorAll('.modal-close, input, button, [tabindex="0"]')||[])
    }
    document.addEventListener('keydown', escape, true)
    return () => {
      document.removeEventListener('keydown', escape, true)
      const returnTarget = () => {
        const key = requestedReturnKeyRef.current || returnKey
        return key ? [...document.querySelectorAll('[data-focus-return]')].find(element => element.getAttribute('data-focus-return') === key) : null
      }
      setTimeout(() => {
        if (focusFirst([returnTarget() || previous])) return
        // The dialog below was hidden until now, and its buttons stay hidden for the first frames of their own transition.
        // Wait for the button that opened this dialog; another control gets the focus only when that button is gone.
        const deadline = performance.now() + 500
        const restore = () => {
          if (document.activeElement && document.activeElement !== document.body) return
          const opener = returnTarget() || (previous !== document.body && previous?.isConnected ? previous : null)
          if (focusFirst([opener])) return
          if (opener && performance.now() < deadline) { requestAnimationFrame(restore); return }
          const top = [...document.querySelectorAll('.overlay-backdrop')].at(-1)
          const surface = top?.querySelector('.modal-content') || top
          if (!focusFirst(surface ? surface.querySelectorAll(focusableSelector) : []) && performance.now() < deadline) requestAnimationFrame(restore)
        }
        requestAnimationFrame(restore)
      }, 0)
    }
  }, [])
  return <ModalDepth.Provider value={depth+1}><span hidden ref={origin} />{createPortal(<div ref={ref} data-modal-depth={depth} className={className} onClick={onClick} {...props}>{children}</div>, document.body)}</ModalDepth.Provider>
}
