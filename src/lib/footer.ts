/** Narrower than this, the labels of the buttons get too close to each other. */
const MIN_BUTTON_WIDTH = 72

/**
 * Which screens have a button in the footer, the most important first. The others move into
 * the menu of the last button, "More", which is always there.
 */
export function fitButtons<T>(
  screens: T[],
  width: number,
): { shown: T[]; hidden: T[] } {
  const count = Math.max(1, Math.floor(width / MIN_BUTTON_WIDTH) - 1)
  return { shown: screens.slice(0, count), hidden: screens.slice(count) }
}
