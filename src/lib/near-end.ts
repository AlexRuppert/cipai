/**
 * An attachment for an empty element at the end of a long list: tells when it is nearly in view, so that only
 * then more is drawn. Put it in a `{#key}` of what is drawn, because it reports only changes after its start.
 */
export const nearEnd =
  (scroller: HTMLElement | undefined, onNear: () => void) =>
  (end: HTMLElement) => {
    if (!scroller) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) onNear()
      },
      { root: scroller, rootMargin: '0px 0px 150% 0px' },
    )
    observer.observe(end)
    return () => observer.disconnect()
  }
