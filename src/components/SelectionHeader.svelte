<!-- Above a list in which several things are being selected: how many, all, and the way out. -->
<script lang="ts">
  import {
    countHidden,
    hasAll,
    toggleAll,
    type Selected,
  } from '@/lib/selection'
  import ListChecks from '@lucide/svelte/icons/list-checks'
  import X from '@lucide/svelte/icons/x'
  import type { Snippet } from 'svelte'
  import ActionButton from './ActionButton.svelte'

  interface Props {
    selected: Selected
    /** Everything in the current list, also what is not loaded yet; null while unknown. */
    shown: number[] | null
    onSelect: (selected: Selected) => void
    onStop: () => void
    /** More buttons. */
    children?: Snippet
  }
  let { selected, shown, onSelect, onStop, children }: Props = $props()

  const hidden = $derived(shown ? countHidden(selected, shown) : 0)
  const isAll = $derived(!!shown && hasAll(selected, shown))
</script>

<ActionButton
  label={`Stop selecting, ${selected.size} selected`}
  onclick={onStop}
>
  <X class="size-4" />
  <span aria-live="polite">{selected.size} selected</span>
</ActionButton>
<ActionButton
  label={isAll ? 'Select none of these' : undefined}
  isDisabled={!shown?.length}
  onclick={() => shown && onSelect(toggleAll(selected, shown))}
>
  <ListChecks class="size-4" />
  {isAll ? 'None' : `All ${shown?.length ?? ''}`}
</ActionButton>
{@render children?.()}
{#if hidden}
  <!-- found with another search or filter -->
  <span class="animate-rise-in self-center px-1 text-sm text-amber-300">
    {hidden} not shown
  </span>
{/if}
