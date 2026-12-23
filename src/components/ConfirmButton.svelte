<script lang="ts">
  import type { LucideIcon } from '@lucide/svelte'
  import { Dialog, Portal } from '@skeletonlabs/skeleton-svelte'
  import { tick } from 'svelte'

  interface Props {
    label: string
    icon: LucideIcon
    title: string
    description: string
    confirmLabel: string
    /** Returns whether it worked. If not, the dialog stays open to try again. */
    onConfirm: () => Promise<boolean>
    /** Called once the dialog is closed, so it may remove this component. */
    onDone?: () => void
    class?: string
  }
  let {
    label,
    icon: Icon,
    title,
    description,
    confirmLabel,
    onConfirm,
    onDone,
    class: className,
  }: Props = $props()

  let isOpen = $state<boolean>(false)
  let isSaving = $state<boolean>(false)

  async function confirm() {
    isSaving = true
    const succeeded = await onConfirm()
    isSaving = false
    if (!succeeded) return
    isOpen = false
    await tick()
    onDone?.()
  }
</script>

<Dialog
  role="alertdialog"
  open={isOpen}
  onOpenChange={({ open }) => (isOpen = open)}
>
  <Dialog.Trigger
    class={['btn btn-sm hover:preset-tonal rounded-full opacity-70', className]}
  >
    <Icon class="size-3.5" />
    {label}
  </Dialog.Trigger>
  <!-- a library has many of these buttons -->
  {#if isOpen}
    <Portal>
      <Dialog.Backdrop class="fixed inset-0 z-50 bg-surface-50-950/70" />
      <Dialog.Positioner
        class="fixed inset-0 z-50 flex justify-center items-center p-4"
      >
        <Dialog.Content
          class="card bg-surface-100-900 w-full max-w-sm p-4 space-y-4 shadow-xl"
        >
          <Dialog.Title class="text-lg font-bold">{title}</Dialog.Title>
          <Dialog.Description>{description}</Dialog.Description>
          <footer class="flex justify-end gap-2">
            <Dialog.CloseTrigger class="btn preset-tonal">
              Cancel
            </Dialog.CloseTrigger>
            <button
              type="button"
              class="btn preset-filled-error-500"
              disabled={isSaving}
              onclick={confirm}
            >
              {confirmLabel}
            </button>
          </footer>
        </Dialog.Content>
      </Dialog.Positioner>
    </Portal>
  {/if}
</Dialog>
