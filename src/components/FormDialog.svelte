<!-- A form, mostly about one word, made for the iPhone keyboard. Open for as long as it exists. -->
<script lang="ts">
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import { Dialog, Portal } from '@skeletonlabs/skeleton-svelte'
  import type { Snippet } from 'svelte'

  interface Props {
    /** What it is about: a word, or anything else as a title. */
    word?: { charText: string; pinyinText: string }
    title?: string
    /** Then a tap beside the form must not throw away what was typed. */
    isChanged: boolean
    canSave?: boolean
    firstField?: HTMLElement
    onSave: () => void
    onClose: () => void
    children: Snippet
  }
  let {
    word,
    title,
    isChanged,
    canSave = isChanged,
    firstField,
    onSave,
    onClose,
    children,
  }: Props = $props()

  /** Remembered here, because a form may take the focus before the dialog looks. */
  const opener = document.activeElement as HTMLElement | null

  /** A menu that opened the form takes the focus back, and closes what came after it. */
  const keepOpen = (event: Event) => event.preventDefault()
</script>

<Dialog
  open
  closeOnInteractOutside={!isChanged}
  initialFocusEl={() => firstField ?? null}
  finalFocusEl={() => (opener?.isConnected ? opener : null)}
  onFocusOutside={keepOpen}
  onRequestDismiss={keepOpen}
  onOpenChange={({ open }) => {
    if (!open) onClose()
  }}
>
  <Portal>
    <Dialog.Backdrop class="fixed inset-0 z-50 bg-surface-50-950/70" />
    <!-- at the top, where the keyboard covers neither the first field nor "Save" -->
    <Dialog.Positioner
      class="fixed inset-0 z-50 flex items-start justify-center p-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:items-center"
    >
      <Dialog.Content
        class="animate-rise-in card flex max-h-full w-full max-w-md flex-col bg-surface-100-900 shadow-xl"
      >
        <form
          class="contents"
          onsubmit={(event) => {
            event.preventDefault()
            onSave()
          }}
        >
          <div
            class="flex shrink-0 items-center gap-2 border-b border-surface-500/20 p-2"
          >
            <Dialog.CloseTrigger type="button" class="btn preset-tonal h-11">
              Cancel
            </Dialog.CloseTrigger>
            <Dialog.Title class="min-w-0 flex-1 truncate text-center">
              {#if word}
                {word.charText}
                <span class="text-sm opacity-70">
                  {convertPinyinToToneMarks(word.pinyinText)}
                </span>
              {:else}{title}{/if}
            </Dialog.Title>
            <button
              type="submit"
              class="btn preset-filled-primary-500 h-11"
              disabled={!canSave}
            >
              Save
            </button>
          </div>
          <div class="flex min-h-0 flex-col gap-3 overflow-y-auto p-3">
            {@render children()}
          </div>
        </form>
      </Dialog.Content>
    </Dialog.Positioner>
  </Portal>
</Dialog>
