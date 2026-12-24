<!-- The tones to choose from for one syllable, and after the answer what was right. -->
<script lang="ts">
  import { TONE_NAMES, type Tone } from '@/lib/tones/tones'
  import { Check, X } from '@lucide/svelte'
  import ToneContour from './ToneContour.svelte'

  interface Props {
    label: string
    tones: Tone[]
    chosen: Tone | null
    /** Null until the answer is complete. */
    right: Tone | null
    onChoose: (tone: Tone) => void
  }

  let { label, tones, chosen, right, onChoose }: Props = $props()
</script>

<div class="grid gap-1.5" role="group" aria-label={label}>
  <p class="text-sm opacity-70">{label}</p>
  <div class="grid auto-cols-fr grid-flow-col gap-2">
    {#each tones as tone (tone)}
      {const isChosen = $derived(chosen === tone)}
      {const isRight = $derived(right === tone)}
      {const isWrong = $derived(right !== null && isChosen && !isRight)}
      <button
        type="button"
        class={[
          'relative flex h-18 min-w-0 flex-col items-center justify-center gap-1 rounded-lg bg-surface-500/15 ring-1 ring-surface-500/30 transition-[opacity,box-shadow,background-color] duration-150',
          right === null &&
            isChosen &&
            'bg-primary-500/25 ring-2 ring-primary-400',
          isRight && 'bg-success-500/15 ring-2 ring-success-500',
          isWrong && 'bg-error-500/20 ring-2 ring-error-300',
          right !== null && !isRight && !isChosen && 'opacity-40',
        ]}
        disabled={right !== null}
        aria-pressed={isChosen}
        aria-label={TONE_NAMES[tone]}
        onclick={() => onChoose(tone)}
      >
        <ToneContour tones={[tone]} class="h-7" />
        <span class="text-xs opacity-80">{tone === 5 ? 'neutral' : tone}</span>
        {#if isRight}
          <Check
            class="absolute right-0.5 top-0.5 size-4 text-success-400"
            aria-label="right"
          />
        {:else if isWrong}
          <X
            class="absolute right-0.5 top-0.5 size-4 text-error-100"
            aria-label="your answer"
          />
        {/if}
      </button>
    {/each}
  </div>
</div>
