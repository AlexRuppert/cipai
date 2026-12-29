<!-- Open for as long as it exists: render it only while it is needed. -->
<script lang="ts" module>
  export interface Confirmation {
    title: string
    description: string
    confirmLabel: string
    /** Nothing is lost by confirming, so the button is not red. */
    isHarmless?: boolean
    cancelLabel?: string
    /** A third way, which also closes the dialog. */
    other?: { label: string; onSelect: () => void }
    /** Returns whether it worked. If not, the dialog stays open to try again. */
    onConfirm: () => Promise<boolean>
    /** Called once the dialog is gone, so it may remove what opened it. */
    onDone?: () => void
  }
</script>

<script lang="ts">
  import { Dialog, Portal } from '@skeletonlabs/skeleton-svelte'
  import { tick } from 'svelte'

  interface Props extends Confirmation {
    onClose: () => void
  }
  let {
    title,
    description,
    confirmLabel,
    isHarmless = false,
    cancelLabel = 'Cancel',
    other,
    onConfirm,
    onDone,
    onClose,
  }: Props = $props()

  let isSaving = $state<boolean>(false)

  async function confirm() {
    // closing removes this component and its props
    const done = onDone
    isSaving = true
    const succeeded = await onConfirm()
    isSaving = false
    if (!succeeded) return
    onClose()
    await tick()
    done?.()
  }
</script>

<Dialog
  role="alertdialog"
  open
  onOpenChange={({ open }) => {
    if (!open) onClose()
  }}
>
  <Portal>
    <Dialog.Backdrop class="fixed inset-0 z-50 bg-surface-50-950/70" />
    <Dialog.Positioner
      class="fixed inset-0 z-50 flex justify-center items-center p-4"
    >
      <Dialog.Content
        class="animate-rise-in card bg-surface-100-900 w-full max-w-sm p-4 space-y-4 shadow-xl"
      >
        <Dialog.Title class="text-lg font-bold">{title}</Dialog.Title>
        <Dialog.Description>{description}</Dialog.Description>
        <footer class="flex flex-wrap justify-end gap-2">
          {#if other}
            <button
              type="button"
              class="btn preset-tonal h-11"
              onclick={() => {
                other.onSelect()
                onClose()
              }}
            >
              {other.label}
            </button>
          {/if}
          <Dialog.CloseTrigger class="btn preset-tonal h-11">
            {cancelLabel}
          </Dialog.CloseTrigger>
          <button
            type="button"
            class={[
              'btn h-11',
              isHarmless
                ? 'preset-filled-primary-500'
                : 'preset-filled-error-500',
            ]}
            disabled={isSaving}
            onclick={confirm}
          >
            {confirmLabel}
          </button>
        </footer>
      </Dialog.Content>
    </Dialog.Positioner>
  </Portal>
</Dialog>
