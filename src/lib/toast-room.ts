/** The element whose buttons messages must not cover, if the screen has one. */
let current: Element | null = null

const setBottom = (value: string | null) =>
  document.documentElement.style.setProperty('--toast-bottom', value)

/**
 * An attachment for the main buttons at the bottom of a screen: messages appear above them.
 * Without it, they appear at the bottom of the screen.
 */
export function keepToastsAbove(element: HTMLElement) {
  current = element
  const root = document.documentElement
  const observer = new ResizeObserver(() => {
    const { top } = element.getBoundingClientRect()
    setBottom(`${Math.round(root.clientHeight - top) + 8}px`)
  })
  observer.observe(element)
  observer.observe(root) // the element can move without changing its size
  return () => {
    observer.disconnect()
    // the next step may have attached its buttons already
    if (current !== element) return
    current = null
    setBottom(null)
  }
}
