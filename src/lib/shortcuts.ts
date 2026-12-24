/** The pressed key if it is meant as a shortcut for the whole screen, otherwise null. */
export function shortcutKey(event: KeyboardEvent): string | null {
  const { target, key } = event
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey)
    return null
  if (target instanceof Element) {
    if (target.closest('[role=dialog], [role=menu]')) return null
    // someone who moves with Tab presses the focused button with Space or Enter
    if (
      (key === ' ' || key === 'Enter') &&
      target.closest('button:focus-visible')
    )
      return null
  }
  return key
}
