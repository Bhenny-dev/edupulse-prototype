import { useCallback, useSyncExternalStore } from 'react'

const cards = new WeakMap()
/** `proposal.card` is the same object in every copy of a proposal; the conversation copies one when it is opened again by a "yes". */
const cardOf = proposal => { const key = proposal.card || proposal; if (!cards.has(key)) cards.set(key, { state: {}, listeners: new Set() }); return cards.get(key) }

/** The state of a card, kept as long as its message stays in the conversation. Closing the panel takes the cards off the page: a saved
 *  announcement must not be offered again, and a preview must not be written twice. Returns the state, a way to change it, and one to read it now. */
export function useCardState(proposal, initial) {
  const card = cardOf(proposal)
  const state = useSyncExternalStore(useCallback(listener => { card.listeners.add(listener); return () => card.listeners.delete(listener) }, [card]), () => card.state)
  const change = useCallback(changes => { card.state = { ...card.state, ...changes }; card.listeners.forEach(listener => listener()) }, [card])
  return [{ ...initial, ...state }, change, () => ({ ...initial, ...card.state })]
}

const running = new Map()
/** A request goes on while the panel is closed. It ends with its card: when that leaves the conversation, or Pulse leaves the page. */
export function startWork(card) { const controller = new AbortController(); running.set(card, controller); return controller.signal }
export const endWork = card => { running.delete(card) }
/** Stops every running request except those of the cards that are kept. */
export const stopWork = (kept = () => false) => { for (const [card, controller] of running) if (!kept(card)) controller.abort() }
