<script lang="ts">
  import type { LucideIcon } from '@lucide/svelte'
  import ConfirmDialog, { type Confirmation } from './ConfirmDialog.svelte'

  interface Props extends Confirmation {
    label: string
    icon: LucideIcon
    class?: string
  }
  let { label, icon: Icon, class: className, ...confirmation }: Props = $props()

  let isOpen = $state<boolean>(false)
</script>

<button
  type="button"
  class={['btn btn-sm hover:preset-tonal rounded-full opacity-70', className]}
  aria-haspopup="dialog"
  onclick={() => (isOpen = true)}
>
  <Icon class="size-3.5" />
  {label}
</button>
{#if isOpen}
  <ConfirmDialog {...confirmation} onClose={() => (isOpen = false)} />
{/if}
