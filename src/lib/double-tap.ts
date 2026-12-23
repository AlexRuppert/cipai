const DOUBLE_TAP_MS = 300

/**
 * For a button that changes its meaning in place, such as from "Show me" to "Ask me later".
 * Create it with the button and call it on every tap: it is true for a tap that comes too
 * soon after the last one, or after the button appeared where another one was tapped.
 */
export function createDoubleTapGuard(now = () => performance.now()) {
  let last = now()
  return () => {
    const isSecondTap = now() - last < DOUBLE_TAP_MS
    if (!isSecondTap) last = now()
    return isSecondTap
  }
}
