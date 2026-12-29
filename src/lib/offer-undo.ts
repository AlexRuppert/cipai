import { toaster } from '@/components/Toaster.svelte'

/** Says what was just removed without a question, with a way to get it back. */
export const offerUndo = (title: string, undo: () => void) =>
  void toaster.success({ title, action: { label: 'Undo', onClick: undo } })
