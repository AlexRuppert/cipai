<!-- Which tones and pairs of tones the user hears or says with certainty. -->
<script lang="ts">
  import { TONE_NAMES, type Tone } from '@/lib/tones/tones'
  import {
    isBeginner,
    levelIn,
    nameOfSound,
    SOUNDS,
    summarize,
    toSound,
    type Level,
    type Sound,
    type Training,
  } from '@/lib/tones/training'
  import Ear from '@lucide/svelte/icons/ear'
  import ToneContour from './ToneContour.svelte'

  interface Props {
    training: Training
    /** Where the screen does not say it. */
    title?: string
    /** What to call tones that were never asked. */
    unknown: string
    onSelect: (sound: Sound) => void
  }

  let { training, title, unknown, onSelect }: Props = $props()

  const FIRST: Tone[] = [1, 2, 3, 4]
  const SECOND: (Tone | null)[] = [null, 1, 2, 3, 4, 5]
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

  const counts = $derived(summarize(training))
  const asked = $derived(SOUNDS.size - counts.leftOut)
  const shownLevels = $derived(
    (Object.keys(LOOKS) as Level[]).filter((level) => counts[level]),
  )
</script>

{#snippet cell(sound: Sound)}
  {const level = $derived(levelIn(training, sound))}
  <button
    type="button"
    class={[
      'flex h-11 w-full items-center justify-center rounded-md transition-colors duration-150 motion-reduce:transition-none',
      LOOKS[level],
    ]}
    aria-label={`${nameOfSound(sound)}: ${labels[level]}`}
    onclick={() => onSelect(sound)}
  >
    {#if level === 'unsure'}<Ear class="size-4" aria-hidden="true" />{/if}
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
  <table class="w-full table-fixed border-separate border-spacing-1 text-xs">
    <caption
      class={isBeginner(training)
        ? 'pb-1 text-left text-sm text-surface-300'
        : 'sr-only'}
    >
      Rows are the first syllable, columns the second. Tap a field to train it
      soon or to leave it out.
    </caption>
    <thead>
      <tr>
        <td></td>
        {#each SECOND as tone (tone)}
          <th scope="col" class="font-normal">
            {#if tone}
              <ToneContour tones={[tone]} isPlain class="mx-auto h-5" />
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
            <ToneContour tones={[first]} isPlain class="mx-auto h-5" />
            <span class="sr-only">{TONE_NAMES[first]}</span>
          </th>
          {#each SECOND as second (second)}
            <td class="p-0">
              {#if first === 3 && second === 3}
                <span
                  class="flex h-11 items-center justify-center text-surface-300"
                >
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
