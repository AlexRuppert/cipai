/** What has the focus, as far as it matters for keys. */
export type KeyFocus = 'text' | 'choice' | 'chosen' | 'button' | null

type PressedKey = Pick<
  KeyboardEvent,
  | 'key'
  | 'repeat'
  | 'isComposing'
  | 'defaultPrevented'
  | 'ctrlKey'
  | 'metaKey'
  | 'altKey'
>

/** The key if it is meant for the screen and not for what has the focus, otherwise null. */
export function keyForScreen(
  event: PressedKey,
  focus: KeyFocus,
): string | null {
  const { key } = event
  if (event.defaultPrevented || event.isComposing || event.repeat) return null
  if (event.ctrlKey || event.metaKey || focus === 'text') return null
  // whoever still holds Alt means the same key, not the browser, such as going back with the left
  // arrow; digits open the main screens. Windows can take Alt with Space before the page sees it.
  if (event.altKey && /^\d$/.test(key)) return null
  // someone who moves with Tab presses the focused button with Space or Enter
  if (focus === 'button' && (key === ' ' || key === 'Enter')) return null
  if (focus === 'choice' && key === ' ') return null
  if ((focus === 'choice' || focus === 'chosen') && key.startsWith('Arrow'))
    return null
  return key
}

const FIELDS = 'input, textarea, select, [contenteditable=true]'
const NOT_TYPED = ['radio', 'checkbox', 'range', 'button', 'file']

function focusOf(target: EventTarget | null): KeyFocus {
  if (!(target instanceof Element)) return null
  const field = target.closest(FIELDS)
  if (field) {
    // after a click on a switch, Space is free for the main button
    if (field.matches('[type=radio]:checked')) return 'chosen'
    const isChoice =
      field instanceof HTMLSelectElement ||
      (field instanceof HTMLInputElement && NOT_TYPED.includes(field.type))
    return isChoice ? 'choice' : 'text'
  }
  if (target.closest(':is(button, a, summary):focus-visible')) return 'button'
  return null
}

export const isTyping = (target: EventTarget | null) =>
  focusOf(target) === 'text'

/**
 * The pressed key if it is meant as a shortcut for the whole screen, otherwise null. Only for keys
 * without a button of their own; a button gets its key with `hotkey`.
 */
export function shortcutKey(event: KeyboardEvent): string | null {
  return openPopup() ? null : keyForScreen(event, focusOf(event.target))
}

export interface KeyAttributes {
  'data-hotkey'?: string
  'data-key-hint'?: string
  'aria-keyshortcuts'?: string
  title?: string
}

const withKey = (key: string, title?: string) => ({
  'aria-keyshortcuts': key.replace(' ', '+'),
  ...(title && { title: `${title} (${key})` }),
})

/**
 * Attributes for a button that this key presses, as long as it is visible and enabled. A tap on
 * Alt shows the key on it. A text field gets the focus instead.
 */
export const hotkey = (key: string, title?: string): KeyAttributes => ({
  'data-hotkey': key,
  ...withKey(key, title),
})

/** As `hotkey`, but the key is handled elsewhere. */
export const keyHint = (key: string, title?: string): KeyAttributes => ({
  'data-key-hint': key,
  ...withKey(key, title),
})

/** For choices: the first nine have a digit. */
export const digitKey = (index: number): string | undefined =>
  index < 9 ? String(index + 1) : undefined

const isShown = (element: Element) =>
  element.checkVisibility({ visibilityProperty: true })

/** The dialog, popover or menu that is open last; the keys of the screen behind it rest. */
export const openPopup = (): Element | undefined =>
  [
    ...document.querySelectorAll(
      '[role=dialog], [role=alertdialog], [role=menu]',
    ),
  ].findLast(isShown)

/** The row of a virtual list that an element is in. */
export const LIST_ROW = '[data-svl-item]'

/** What can be pressed now, or only has a label, with one element for each key. */
export function reachableKeys(): Map<string, HTMLElement> {
  const popup = openPopup()
  const keys = new Map<string, HTMLElement>()
  // letters choose an entry of a menu
  if (popup?.role === 'menu') return keys
  const currentRow = document.activeElement?.closest(LIST_ROW)
  const elements = (popup ?? document).querySelectorAll<HTMLElement>(
    '[data-hotkey], [data-key-hint]',
  )
  for (const element of elements) {
    const key = element.dataset.hotkey ?? element.dataset.keyHint!
    const row = element.closest(LIST_ROW)
    if (keys.has(key) || (row && row !== currentRow)) continue
    if (element.matches(':disabled, [aria-disabled=true], [inert] *')) continue
    if (isShown(element)) keys.set(key, element)
  }
  return keys
}

/** Presses the button of this key. Returns whether there was one. */
export function pressHotkey(event: KeyboardEvent): boolean {
  const pressed = keyForScreen(event, focusOf(event.target))
  if (!pressed) return false
  const name = pressed === ' ' ? 'Space' : pressed.toLowerCase()
  const element = [...reachableKeys()].find(
    ([key]) => key.toLowerCase() === name.toLowerCase(),
  )?.[1]
  if (!element?.dataset.hotkey) return false
  event.preventDefault()
  if (element instanceof HTMLInputElement) {
    element.focus()
    element.select()
  } else element.click()
  return true
}
