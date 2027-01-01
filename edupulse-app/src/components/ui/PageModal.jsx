import { useId } from 'react'
import { X } from 'lucide-react'
import ModalLayer from './ModalLayer'
import './page-modal.css'

/** A full working page with a fixed heading and one independently scrolling body. `item` is the saved item it shows, so the chat knows what "this quiz" is. */
export default function PageModal({ title, subtitle, label, closeLabel, closeDisabled = false, onClose, children, footer, className = '', bodyClassName = '', fullScreen = false, overlayClassName = '', returnFocusKey, item }) {
  const heading = useId()
  const dismiss = closeDisabled ? undefined : onClose
  return <ModalLayer className={`overlay-backdrop page-modal-overlay ${fullScreen ? 'page-modal-overlay-fullscreen' : ''} ${overlayClassName}`} onDismiss={dismiss} returnFocusKey={returnFocusKey} onClick={event => { if (event.target === event.currentTarget) dismiss?.() }}>
    <section className={`modal-content page-modal ${fullScreen ? 'page-modal-fullscreen' : ''} ${className}`} role="dialog" aria-modal="true" aria-label={label} aria-labelledby={label ? undefined : heading} data-pulse-item={item}>
      <header className="page-modal-header"><div><h2 id={heading}>{title}</h2>{subtitle && <p className="text-sm text-muted">{subtitle}</p>}</div><button type="button" className="modal-close" aria-label={closeLabel || `Close ${label || (typeof title === 'string' ? title : 'page')}`} disabled={closeDisabled} onClick={dismiss}><X size={20} aria-hidden="true" /></button></header>
      <div className={`page-modal-body ${bodyClassName}`}>{children}</div>
      {footer && <footer className="page-modal-footer">{footer}</footer>}
    </section>
  </ModalLayer>
}
