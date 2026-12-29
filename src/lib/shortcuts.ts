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

/** The keys of a question with choices: Space goes on, and the digits choose from the first one. */
export const answerKeys =
  (onSpace: () => void, onChoose: (index: number) => void) =>
  (event: KeyboardEvent) => {
    const key = shortcutKey(event)
    if (key === ' ') {
      event.preventDefault()
      onSpace()
    } else if (key && /^[1-9]$/.test(key)) onChoose(Number(key) - 1)
  }
