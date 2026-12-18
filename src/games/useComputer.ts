import { onBeforeUnmount, ref } from 'vue'
import ComputerWorker from './computer.worker?worker&inline'
import { sharedLearnedMove } from './learning'

/** A worker belongs to one turn; undo/restart/navigation terminate stale searches. */
export function useComputer<T, State = number[]>(
  kind: 'gomoku' | 'xiangqi' | 'chess' | 'go' | 'billiards',
  accept: (move: T | null) => void,
) {
  const thinking = ref(false),
    error = ref('')
  let worker: Worker | undefined,
    watchdog: ReturnType<typeof setTimeout> | undefined,
    experienceRequest: AbortController | undefined
  function cancel() {
    if (watchdog) clearTimeout(watchdog)
    watchdog = undefined
    experienceRequest?.abort()
    experienceRequest = undefined
    worker?.terminate()
    worker = undefined
    thinking.value = false
  }
  async function run(board: State, difficulty: number, side: number) {
    cancel()
    error.value = ''
    thinking.value = true
    let active: Worker | undefined
    const fail = () => {
      if (worker !== active) return
      cancel()
      error.value = '电脑暂时没能完成思考，请重试或悔棋。'
    }
    try {
      const current = new ComputerWorker()
      active = current
      worker = current
      current.onmessage = (event: MessageEvent<T | null>) => {
        if (worker !== current) return
        cancel()
        accept(event.data)
      }
      current.onerror = (event) => {
        event.preventDefault()
        if (worker === current) fail()
      }
      current.onmessageerror = () => {
        if (worker === current) fail()
      }
      watchdog = setTimeout(fail, 8000)
      // Vue state may contain proxies; send a detached, serializable turn snapshot.
      // Shared experience is optional; a slow lookup must not hold up local play.
      const request = new AbortController()
      experienceRequest = request
      const lookupTimeout = setTimeout(() => request.abort(), 500)
      let collectiveMove
      try {
        collectiveMove =
          kind === 'billiards'
            ? undefined
            : await sharedLearnedMove(kind, board, side, request.signal)
      } finally {
        clearTimeout(lookupTimeout)
        if (experienceRequest === request) experienceRequest = undefined
      }
      if (worker !== current) return
      current.postMessage({
        kind,
        board: JSON.parse(JSON.stringify(board)),
        difficulty,
        side,
        learnedMove: collectiveMove,
      })
    } catch {
      fail()
    }
  }
  onBeforeUnmount(cancel)
  return { thinking, error, run, cancel }
}
