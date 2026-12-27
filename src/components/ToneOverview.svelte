<!-- Which tones and pairs of tones the user hears or says with certainty. -->
<script lang="ts">
  import { TONE_NAMES, type Tone } from '@/lib/tones/tones'
  import {
    nameOfSound,
    toSound,
    type Sound,
    type Training,
  } from '@/lib/tones/training'
  import { levelOf, type Certainty } from '@/lib/training/certainty'
  import Ban from '@lucide/svelte/icons/ban'
  import Check from '@lucide/svelte/icons/check'
  import CircleDashed from '@lucide/svelte/icons/circle-dashed'
  import Ear from '@lucide/svelte/icons/ear'
  import Minus from '@lucide/svelte/icons/minus'
  import type { Component } from 'svelte'
  import ToneContour from './ToneContour.svelte'

  interface Props {
    training: Training
    title: string
    /** What to call tones that were never asked. */
    unknown: string
    onSelect: (sound: Sound) => void
  }

  let { training, title, unknown, onSelect }: Props = $props()

  const FIRST: Tone[] = [1, 2, 3, 4]
  const SECOND: (Tone | null)[] = [null, 1, 2, 3, 4, 5]
  const LEVELS = $derived<
    Record<
      Certainty | 'leftOut',
      { label: string; icon: Component; className: string }
    >
  >({
    certain: {
      label: 'certain',
      icon: Check,
      className: 'bg-success-500/25 text-success-300',
    },
    learning: {
      label: 'getting there',
      icon: CircleDashed,
      className: 'bg-secondary-500/25 text-secondary-200',
    },
    unsure: {
      label: 'missed lately',
      icon: Ear,
      className: 'bg-warning-500/25 text-warning-200',
    },
    new: {
      label: unknown.toLowerCase(),
      icon: Minus,
      className: 'bg-surface-500/10 text-surface-400',
    },
    leftOut: {
      label: 'not asked',
      icon: Ban,
      className: 'text-surface-400 ring-1 ring-inset ring-surface-500/30',
    },
  })
</script>

{#snippet cell(sound: Sound)}
  {const level = $derived(
    training.leftOut.includes(sound)
      ? 'leftOut'
      : levelOf(training.answers[sound]),
  )}
  {const { icon: Icon, label, className } = $derived(LEVELS[level])}
  <button
    type="button"
    class={[
      'flex h-11 w-full items-center justify-center rounded-md',
      className,
    ]}
    aria-label={`${nameOfSound(sound)}: ${label}`}
    onclick={() => onSelect(sound)}
  >
    <Icon class="size-4" aria-hidden="true" />
  </button>
{/snippet}

<section class="grid gap-2">
  <h2 class="heading text-lg">{title}</h2>
  <table class="w-full table-fixed border-separate border-spacing-1 text-xs">
    <caption class="pb-1 text-left text-sm opacity-70">
      Rows are the first syllable, columns the second. Tap a field to train it
      soon or to leave it out.
    </caption>
    <thead>
      <tr>
        <td></td>
        {#each SECOND as tone (tone)}
          <th scope="col" class="font-normal">
            {#if tone}
              <ToneContour tones={[tone]} class="mx-auto h-5" />
              <span class="sr-only">{TONE_NAMES[tone]}</span>
            {:else}
              alone
            {/if}
          </th>
        {/each}
      </tr>
    </thead>
    <tbody>
      {#each FIRST as first (first)}
        <tr>
          <th scope="row" class="font-normal">
            <ToneContour tones={[first]} class="mx-auto h-5" />
            <span class="sr-only">{TONE_NAMES[first]}</span>
          </th>
          {#each SECOND as second (second)}
            <td class="p-0">
              {#if first === 3 && second === 3}
                <span class="flex h-11 items-center justify-center opacity-60">
                  = 2 – 3
                </span>
              {:else}
                {@render cell(toSound(second ? [first, second] : [first]))}
              {/if}
            </td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
  <ul class="flex flex-wrap gap-x-4 gap-y-1 text-xs">
    {#each Object.values(LEVELS) as { label, icon: Icon, className } (label)}
      <li class="flex items-center gap-1.5">
        <span class={['rounded p-0.5', className]}>
          <Icon class="size-3" aria-hidden="true" />
        </span>
        {label}
      </li>
    {/each}
  </ul>
  <p class="text-xs opacity-70">
    Two third tones in a row sound like a second and a third one. The last five
    answers count. They do not affect your reviews.
  </p>
</section>
