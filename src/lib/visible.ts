/** Resolves as soon as the user sees the app. */
export const becomesVisible = () =>
  new Promise<void>((resolve) => {
    const look = () => {
      if (document.visibilityState !== 'visible') return
      document.removeEventListener('visibilitychange', look)
      resolve()
    }
    document.addEventListener('visibilitychange', look)
    look()
  })

/** Keeps the screen on for work that takes minutes, also after the user was in another app. Returns how to end that. */
export function keepScreenOn(): () => void {
  let lock: WakeLockSentinel | null = null
  let isOver = false
  const request = async () => {
    if (document.visibilityState !== 'visible') return
    const given = await navigator.wakeLock?.request('screen').catch(() => null)
    // the user may have left meanwhile
    if (isOver) void given?.release()
    else lock = given ?? null
  }
  document.addEventListener('visibilitychange', request)
  void request()
  return () => {
    isOver = true
    document.removeEventListener('visibilitychange', request)
    void lock?.release()
  }
}

/**
 * For work that iOS ends in the background: the screen stays on, and the work begins again when the user returns to
 * the app. So it must skip what is done already.
 */
export async function workWhileVisible<T>(
  work: () => Promise<T>,
  signal: AbortSignal,
): Promise<T> {
  const letScreenOff = keepScreenOn()
  try {
    for (;;) {
      let wasHidden = document.visibilityState === 'hidden'
      const look = () => (wasHidden ||= document.visibilityState === 'hidden')
      document.addEventListener('visibilitychange', look)
      try {
        return await work()
      } catch (error) {
        if (signal.aborted || !wasHidden) throw error
      } finally {
        document.removeEventListener('visibilitychange', look)
      }
      await becomesVisible()
    }
  } finally {
    letScreenOff()
  }
}
