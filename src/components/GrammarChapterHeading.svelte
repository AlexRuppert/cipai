<!--
  A chapter in the grammar list, with how much of it the user has learned. The two numbers
  stand above the buttons of the points that change them.
-->
<script lang="ts">
  import type { CatalogueEntry } from '@/lib/grammar/grammar'
  import { countStates } from '@/lib/grammar/states'
  import { grammarStates } from '@/stores/grammar'
  import { GRAMMAR_STATES } from './GrammarStateButtons.svelte'

  interface Props {
    title: string
    /** All of the chapter, also those that the filter hides. */
    points: CatalogueEntry[]
  }
  let { title, points }: Props = $props()

  const counts = $derived(countStates(points, grammarStates.value ?? {}))
  const share = (count: number) => `${(count / points.length) * 100}%`
</script>

<div
  class="relative flex min-h-14 items-center overflow-hidden rounded-lg bg-(--screen)/14 pb-1 pl-3.5"
>
  <div class="min-w-0 flex-1">
    <h2 class="heading truncate">{title}</h2>
    <p class="text-xs">
      {counts.new === points.length ? 'All' : counts.new} of {points.length} new
    </p>
  </div>
  {#each [GRAMMAR_STATES.learning, GRAMMAR_STATES.known] as { label, icon: Icon, on }, index (label)}
    {const count = $derived(index ? counts.known : counts.learning)}
    <span
      class={[
        'flex w-11 shrink-0 flex-col items-center text-sm font-semibold',
        count ? on : 'opacity-40',
      ]}
      role="img"
      aria-label={`${label}: ${count}`}
      title={label}
    >
      <Icon class="size-4" />
      {count}
    </span>
  {/each}
  <div
    class="absolute inset-x-0 bottom-0 flex h-1 bg-surface-500/40"
    aria-hidden="true"
  >
    <span
      class="bg-success-400 transition-[width] duration-300 motion-reduce:transition-none"
      style:width={share(counts.known)}
    ></span>
    <span
      class="bg-primary-300 transition-[width] duration-300 motion-reduce:transition-none"
      style:width={share(counts.learning)}
    ></span>
  </div>
</div>
