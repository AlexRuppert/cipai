import { toaster } from '@/components/Toaster.svelte'

export const announceIncluded = (charText: string) =>
  toaster.success({
    title: 'Included in review',
    description: `${charText} comes up again.`,
  })

/** With a way back, because the menu entry is easy to hit by accident. Returns the id of the message. */
export const announceExcluded = (charText: string, onUndo: () => void) =>
  toaster.create({
    type: 'success',
    title: 'Excluded from review',
    description: `${charText} stays in your library, under "Excluded".`,
    duration: 8000, // time to notice the mistake
    action: { label: 'Undo', onClick: onUndo },
  })
