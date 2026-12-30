const FRAMES = 3

/**
 * Scrolls now and again in the next frames. Rows with `content-visibility: auto` get their real height
 * only when they come near the screen, which moves what is below them. Safari does not make up for it.
 */
export function scrollSteadily(scroll: () => void, frames = FRAMES) {
  scroll()
  if (frames) requestAnimationFrame(() => scrollSteadily(scroll, frames - 1))
}

/** Its distance from the top of the scrolled content, without the movement of animations. */
export function topWithin(scroller: Element, element: HTMLElement): number {
  let top = 0
  let at: Element | null = element
  while (
    at instanceof HTMLElement &&
    at !== scroller &&
    scroller.contains(at)
  ) {
    top += at.offsetTop
    at = at.offsetParent
  }
  return top
}
