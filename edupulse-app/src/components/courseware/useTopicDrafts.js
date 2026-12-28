import { useCallback, useRef } from 'react'
import { useWorkspace } from '../../context/WorkspaceContext'
import { draftTopics } from '../../utils/topicGeneration'

/** Runs `draftTopics` on the open workspace: it waits for other saves and continues from the copy the server confirmed. */
export default function useTopicDrafts() {
  const workspace = useWorkspace(), live = useRef(workspace), latest = useRef(workspace)
  live.current = workspace; latest.current = workspace
  return useCallback(options => draftTopics({
    ...options,
    current: () => latest.current,
    save: async change => {
      while (live.current.saving || live.current.loading) {
        options.signal.throwIfAborted()
        await new Promise(resolve => { setTimeout(resolve, 150) })
      }
      const receipt = await live.current.commit(change)
      latest.current = receipt.data
      return receipt
    },
  }), [])
}
