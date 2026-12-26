export type AccountScopedValue<T> = { ownerId: string; value: T }
export type AgentRunReport = { checkedAt: string; agents: { agent: string; operation: 'invoke_agent'; steps: number; ms: number; status: string; goalMet: boolean }[] }
export type ScopedAgentRun = AccountScopedValue<AgentRunReport | null>

export function visibleForOwner<T>(state: AccountScopedValue<T> | null | undefined, ownerId: string): T | null {
  return state?.ownerId === ownerId ? state.value : null
}

export function visibleAgentRun(state: ScopedAgentRun | null | undefined, ownerId: string): AgentRunReport | null {
  return visibleForOwner(state, ownerId)
}

export function recordAgentRun(state: ScopedAgentRun | null | undefined, incoming: AgentRunReport, ownerId: string): ScopedAgentRun {
  const current = visibleAgentRun(state, ownerId)
  if (!incoming) return { ownerId, value: current }
  const currentTime = current ? Date.parse(current.checkedAt) : Number.NEGATIVE_INFINITY
  const nextTime = Date.parse(incoming.checkedAt)
  return { ownerId, value: currentTime > nextTime ? current : incoming }
}
