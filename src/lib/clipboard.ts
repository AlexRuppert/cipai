/**
 * The text in the clipboard, or null. The browser may refuse, or ask first; the keyboard
 * can always paste, so the field then gets the focus.
 */
export async function readClipboard(field?: HTMLElement) {
  const text = await navigator.clipboard.readText().catch(() => '')
  if (text.trim()) return text
  field?.focus()
  return null
}
