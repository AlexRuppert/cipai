<!-- How a training picks what it asks, and what the user can change about it. -->
<script lang="ts">
  import type { Choices } from '@/lib/training/choices'
  import X from '@lucide/svelte/icons/x'
  import type { Snippet } from 'svelte'
  import BottomSheet from './BottomSheet.svelte'
  import Disclosure from './Disclosure.svelte'
  import FilterChip from './FilterChip.svelte'

  interface Props {
    title: string
    choices: Choices
    /** Whether anything is left to ask. */
    hasAny: boolean
    /** Whether a round goes on behind the sheet. */
    isInRound: boolean
    nameOf: (item: string) => string
    /** How it picks; the first one is always visible. */
    rules: [string, ...string[]]
    groups: Snippet
    onSoon: (item: string) => void
    onLeaveOut: (item: string) => void
    onStart: () => void
    onClose: () => void
  }
  let {
    title,
    choices,
    hasAny,
    isInRound,
    nameOf,
    rules,
    groups,
    onSoon,
    onLeaveOut,
    onStart,
    onClose,
  }: Props = $props()

  // svelte-ignore state_referenced_locally
  const groupBefore = choices.group
  const canStart = $derived(
    hasAny && (!isInRound || choices.group !== groupBefore),
  )
</script>

{#snippet chosen(
  heading: string,
  items: string[],
  action: string,
  onRemove: (item: string) => void,
)}
  {#if items.length}
    <section>
      <h3 class="heading">{heading}</h3>
      <div class="flex flex-wrap gap-x-2">
        {#each items as item (item)}
          <FilterChip
            label={`${action}: ${nameOf(item)}`}
            onclick={() => onRemove(item)}
          >
            <span class="text-base">{nameOf(item)}</span>
            <X class="size-3.5 opacity-70" />
          </FilterChip>
        {/each}
      </div>
    </section>
  {/if}
{/snippet}

<BottomSheet {title} {onClose}>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-4">
    {@render groups()}
    {@render chosen(
      'In the next round',
      choices.soon,
      'Do not train soon',
      onSoon,
    )}
    {@render chosen('Not asked', choices.leftOut, 'Ask again', onLeaveOut)}
    <Disclosure class="text-sm">
      {#snippet summary()}{rules[0]}{/snippet}
      <ul class="grid list-disc gap-1 pr-2 pb-2 pl-6 text-sm">
        {#each rules.slice(1) as rule (rule)}
          <li>{rule}</li>
        {/each}
        <li>Your answers and choices do not affect your reviews.</li>
      </ul>
    </Disclosure>
  </div>
  {#snippet footer()}
    <button
      type="button"
      class="btn preset-tonal h-11 flex-1 rounded-full"
      onclick={onClose}
    >
      Close
    </button>
    {#if canStart}
      <button
        type="button"
        class="btn animate-rise-in preset-filled-primary-500 h-11 flex-1 rounded-full"
        onclick={onStart}
      >
        Start new round
      </button>
    {/if}
  {/snippet}
</BottomSheet>
