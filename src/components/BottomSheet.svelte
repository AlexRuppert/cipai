<!-- Choices at the bottom of the screen, near the thumb. Open for as long as it exists. -->
<script lang="ts">
  import { Dialog, Portal } from '@skeletonlabs/skeleton-svelte'
  import type { Snippet } from 'svelte'

  interface Props {
    title: string
    /** A menu that opened it takes the focus back, which must not close it. */
    isFromMenu?: boolean
    onClose: () => void
    children: Snippet
    /** Buttons that stay visible below, instead of "Close". */
    footer?: Snippet
  }
  let { title, isFromMenu, onClose, children, footer }: Props = $props()

  function keepOpen(event: Event) {
    if (isFromMenu) event.preventDefault()
  }
</script>

<Dialog
  open
  onFocusOutside={keepOpen}
  onRequestDismiss={keepOpen}
  onOpenChange={({ open }) => {
    if (!open) onClose()
  }}
>
  <Portal>
    <Dialog.Backdrop class="fixed inset-0 z-50 bg-surface-50-950/50" />
    <Dialog.Positioner
      class="fixed inset-0 z-50 flex items-end justify-center p-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:items-center"
    >
      <Dialog.Content
        class="animate-rise-in card flex max-h-full w-full max-w-md flex-col overflow-hidden bg-surface-100-900 shadow-xl"
      >
        <Dialog.Title class="px-4 pt-4 pb-2 text-base font-medium">
          {title}
        </Dialog.Title>
        <div
          class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-2"
        >
          {@render children()}
        </div>
        <footer class="flex gap-2 border-t border-surface-300-700 p-3">
          {#if footer}
            {@render footer()}
          {:else}
            <Dialog.CloseTrigger class="btn preset-tonal h-11 flex-1">
              Close
            </Dialog.CloseTrigger>
          {/if}
        </footer>
      </Dialog.Content>
    </Dialog.Positioner>
  </Portal>
</Dialog>
