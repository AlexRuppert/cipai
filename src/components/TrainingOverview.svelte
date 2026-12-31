<!-- How well each item of a training is known. A tap on one offers to train it soon or to leave it out. -->
<script lang="ts">
  import { levelIn, summarize, type Level } from '@/lib/training/rounds'
  import type { WithAnswers } from '@/lib/training/choices'
  import Ear from '@lucide/svelte/icons/ear'
  import type { Snippet } from 'svelte'

  interface Props {
    /** All that can be asked. */
    items: Iterable<string>
    training: WithAnswers
    /** Where the screen does not say it. */
    title?: string
    /** What to call what was never asked. */
    unknown: string
    nameOf: (item: string) => string
    onSelect: (item: string) => void
    /** Arranges the fields, which then have no text. Otherwise, each has its name. */
    children?: Snippet<[field: Snippet<[item: string]>]>
  }
  let { items, training, title, unknown, nameOf, onSelect, children }: Props =
    $props()

  /** They differ in brightness too, for those who cannot tell the colors apart. */
  const LOOKS: Record<Level, string> = {
    certain: 'bg-success-500/70',
    learning: 'bg-success-500/25',
    unsure: 'bg-warning-500/40 text-warning-100',
    new: 'bg-surface-500/20',
    leftOut: 'border border-dashed border-surface-500',
  }
  const labels = $derived<Record<Level, string>>({
    certain: 'certain',
    learning: 'getting there',
    unsure: 'missed lately',
    new: unknown.toLowerCase(),
    leftOut: 'not asked',
  })

  const all = $derived([...items])
  const counts = $derived(summarize(all, training))
  const asked = $derived(all.length - counts.leftOut)
  const shownLevels = $derived(
    (Object.keys(LOOKS) as Level[]).filter((level) => counts[level]),
  )
</script>

{#snippet field(item: string)}
  {const level = $derived(levelIn(training, item))}
  <button
    type="button"
    class={[
      'flex h-11 w-full items-center justify-center gap-1.5 rounded-md transition-colors duration-150 motion-reduce:transition-none',
      LOOKS[level],
    ]}
    aria-label={`${nameOf(item)}: ${labels[level]}`}
    onclick={() => onSelect(item)}
  >
    {#if level === 'unsure'}<Ear class="size-4" aria-hidden="true" />{/if}
    {#if !children}{nameOf(item)}{/if}
  </button>
{/snippet}

<section class="grid gap-3">
  {#if title}<h2 class="heading text-lg">{title}</h2>{/if}
  <div class="grid gap-2">
    <p>
      {counts.certain} of {asked} certain{counts.unsure
        ? `, ${counts.unsure} missed lately`
        : ''}
    </p>
    <span
      class="flex h-2 overflow-hidden rounded-full bg-surface-500/20"
      aria-hidden="true"
    >
      {#each ['certain', 'learning', 'unsure'] as const as level (level)}
        <span
          class={[
            LOOKS[level],
            'transition-[width] duration-300 motion-reduce:transition-none',
          ]}
          style:width={`${asked ? (counts[level] / asked) * 100 : 0}%`}
        ></span>
      {/each}
    </span>
  </div>
  {#if children}
    {@render children(field)}
  {:else}
    <div class="grid grid-cols-2 gap-1 text-sm sm:grid-cols-3">
      {#each all as item (item)}{@render field(item)}{/each}
    </div>
  {/if}
  <ul class="flex flex-wrap gap-x-4 gap-y-1 text-xs">
    {#each shownLevels as level (level)}
      <li class="flex items-center gap-1.5">
        <span
          class={[
            'flex size-4 items-center justify-center rounded',
            LOOKS[level],
          ]}
        >
          {#if level === 'unsure'}
            <Ear class="size-3" aria-hidden="true" />
          {/if}
        </span>
        {labels[level]}
      </li>
    {/each}
  </ul>
</section>
