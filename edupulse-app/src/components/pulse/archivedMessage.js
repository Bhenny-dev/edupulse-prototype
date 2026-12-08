import { MAX_CHAT_SOURCES } from '../../lib/chatSources'

/** The saved form of a Pulse message: text plus bounded attachment names, never source contents. */
/** @param {any} message */
export const archivedMessage = message => ({
  id: message.id, role: message.from === 'user' ? 'user' : 'assistant',
  text: (message.text || message.proposals?.map((/** @type {any} */ proposal) => proposal.text || `${proposal.type}: ${proposal.label || proposal.courseCode || proposal.attachment?.fileName || 'reviewable proposal'}`).join('\n') || '').slice(0, 20000),
  attachments: (message.attachedNames || message.fileNames || []).slice(0, MAX_CHAT_SOURCES),
  kind: message.mode === 'actions' ? 'action' : message.mode === 'receipt' ? 'receipt' : 'chat',
})
