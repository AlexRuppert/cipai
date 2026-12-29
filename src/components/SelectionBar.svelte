<!-- What can be done with the selected things, near the thumb. Takes the place of the footer. -->
<script lang="ts">
  import { keepToastsAbove } from '@/lib/toast-room'
  import { isFooterHidden } from '@/stores/app'
  import type { LucideIcon } from '@lucide/svelte'
  import LoadingBar from './LoadingBar.svelte'

  interface Action {
    label: string
    icon: LucideIcon
    isDisabled?: boolean
    class?: string
    onclick: () => void
  }
  interface Props {
    actions: Action[]
    /** Nothing is selected yet. */
    isEmpty: boolean
    /** What a button opens is still being loaded. */
    isBusy?: boolean
  }
  let { actions, isEmpty, isBusy = false }: Props = $props()

  function hideFooter() {
    isFooterHidden.value = true
    return () => (isFooterHidden.value = false)
  }
  $effect(hideFooter)
</script>

<div
  class="animate-rise-in relative shrink-0 border-t border-surface-300-700 pb-[env(safe-area-inset-bottom)]"
  role="toolbar"
  aria-label="With the selection"
  {@attach keepToastsAbove}
>
  {#if isBusy}<LoadingBar />{/if}
  <div class="mx-auto flex w-full max-w-md">
    {#each actions as { label, icon: Icon, isDisabled, class: className, onclick } (label)}
      <button
        type="button"
        class={[
          'flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs transition-opacity duration-150 disabled:opacity-40 motion-reduce:transition-none',
          className,
        ]}
        disabled={isEmpty || isBusy || isDisabled}
        {onclick}
      >
        <Icon class="size-5" />
        {label}
      </button>
    {/each}
  </div>
</div>
