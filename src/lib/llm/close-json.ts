/**
 * Makes an answer that was cut off readable: without the item that is not complete, and with the brackets
 * that are missing. What was complete was paid for, so it should not be lost.
 */
export function closeJson(text: string): string {
  const open: string[] = []
  let isInText = false
  /** The end of the last complete item, and what was open there. */
  let end = 0
  let missing = ''
  for (let i = 0; i < text.length; i++) {
    const char = text[i]!
    if (isInText) {
      if (char === '\\') i++
      else if (char === '"') isInText = false
      continue
    }
    if (char === '"') isInText = true
    else if (char === '{') open.push('}')
    else if (char === '[') open.push(']')
    else if (char === '}' || char === ']') open.pop()
    // a comma comes after a complete item, a bracket completes one
    if (char === ',' || char === '}' || char === ']') {
      end = char === ',' ? i : i + 1
      missing = open.toReversed().join('')
    }
  }
  return text.slice(0, end) + missing
}
