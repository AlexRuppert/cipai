/**
 * An attachment for what replaces the content before it, together with `tabindex="-1"`.
 * Otherwise the focus is lost with the button that was pressed, and a screen reader starts
 * at the top again.
 */
export function takeFocus(element: HTMLElement) {
  const isElsewhere = document.activeElement?.closest(
    '[role=dialog], [role=alertdialog], input, textarea',
  )
  if (!isElsewhere) element.focus({ preventScroll: true })
}

/** An attachment for what appears below in a part that scrolls, such as an answer. */
export function scrollToShow(element: HTMLElement) {
  const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches
  element.scrollIntoView({
    block: 'nearest',
    behavior: isCalm ? 'instant' : 'smooth',
  })
}
