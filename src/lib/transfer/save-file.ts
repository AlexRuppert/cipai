import { format } from 'date-fns'

export const textFile = (name: string, text: string) =>
  new File([text], name, {
    type: name.endsWith('.json') ? 'application/json' : 'text/plain',
  })

/** Such as `cipai-words-2026-12-24.txt`. */
export const datedName = (name: string, ending: string, now = new Date()) =>
  `cipai-${name}-${format(now, 'yyyy-MM-dd')}.${ending}`

/** Phones share files; an installed app on iOS cannot be relied on to download them. */
const canShare = (file: File) =>
  matchMedia('(pointer: coarse)').matches &&
  !!navigator.canShare?.({ files: [file] })

function download(file: File) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
}

/**
 * Hands the file to the user. `blocked` if the browser wants a new tap, because
 * loading the file took too long since the last one.
 */
export async function saveFile(
  file: File,
): Promise<'saved' | 'cancelled' | 'blocked'> {
  if (!canShare(file)) {
    download(file)
    return 'saved'
  }
  try {
    // only the file: with a title, iOS would save a second one with that text
    await navigator.share({ files: [file] })
    return 'saved'
  } catch (error) {
    const name = error instanceof Error ? error.name : ''
    if (name === 'AbortError') return 'cancelled'
    if (name === 'NotAllowedError') return 'blocked'
    download(file)
    return 'saved'
  }
}
