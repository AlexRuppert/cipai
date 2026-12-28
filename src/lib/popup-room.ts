const inset = (name: string) =>
  parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue(name),
  ) || 0

/** Where popups may be: the screen without the notch and the home indicator. */
function roomForPopups() {
  const top = inset('--safe-top')
  const { clientWidth, clientHeight } = document.documentElement
  return {
    x: 0,
    y: top,
    width: clientWidth,
    height: clientHeight - top - inset('--safe-bottom'),
  }
}

/**
 * For the `positioning` of every popover and menu. It also sets `--available-height`, to which
 * app.css limits their content, so that all of it can be reached by scrolling.
 */
export const POPUP_ROOM = { boundary: roomForPopups }
