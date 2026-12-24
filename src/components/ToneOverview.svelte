<!-- Which tones and pairs of tones the user hears with certainty. -->
<script lang="ts">
  import { TONE_NAMES, type Tone } from '@/lib/tones/tones'
  import {
    certaintyOf,
    type Certainty,
    type Training,
  } from '@/lib/tones/training'
  import { Check, CircleDashed, Ear, Minus } from '@lucide/svelte'
  import type { Component } from 'svelte'
  import ToneContour from './ToneContour.svelte'

  interface Props {
    answers: Training['answers']
  }

  let { answers }: Props = $props()

  const FIRST: Tone[] = [1, 2, 3, 4]
  const SECOND: (Tone | null)[] = [null, 1, 2, 3, 4, 5]
  const LEVELS: Record<
    Certainty,
    { label: string; icon: Component; className: string }
  > = {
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
      label: 'comes more often',
      icon: Ear,
      className: 'bg-warning-500/25 text-warning-200',
    },
    new: {
      label: 'not heard yet',
      icon: Minus,
      className: 'bg-surface-500/10 text-surface-400',
    },
  }
</script>

{#snippet cell(level: Certainty)}
  {const { icon: Icon, label, className } = $derived(LEVELS[level])}
  <span class={['flex h-10 items-center justify-center rounded-md', className]}>
    <Icon class="size-4" aria-hidden="true" />
    <span class="sr-only">{label}</span>
  </span>
{/snippet}

<section class="grid gap-2">
  <h2 class="text-lg font-medium">What you hear</h2>
  <table class="w-full table-fixed border-separate border-spacing-1 text-xs">
    <caption class="pb-1 text-left text-sm opacity-70">
      Rows are the first syllable, columns the second.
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
                <span class="flex h-10 items-center justify-center opacity-60">
                  = 2 – 3
                </span>
              {:else}
                {@render cell(
                  certaintyOf(answers[second ? `${first}-${second}` : first]),
                )}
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
    answers count. They stay on this device and do not affect your reviews.
  </p>
</section>
