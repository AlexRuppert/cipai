<!-- Which tones and pairs of tones the user hears or says with certainty. -->
<script lang="ts">
  import { TONE_NAMES, type Tone } from '@/lib/tones/tones'
  import {
    nameOfSound,
    SOUNDS,
    toSound,
    type Sound,
    type Training,
  } from '@/lib/tones/training'
  import { isBeginner } from '@/lib/training/rounds'
  import ToneContour from './ToneContour.svelte'
  import TrainingOverview from './TrainingOverview.svelte'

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
</script>

<TrainingOverview
  items={SOUNDS}
  {training}
  {title}
  {unknown}
  nameOf={nameOfSound}
  {onSelect}
>
  {#snippet children(field)}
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
                  {@render field(toSound(second ? [first, second] : [first]))}
                {/if}
              </td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
  {/snippet}
</TrainingOverview>
