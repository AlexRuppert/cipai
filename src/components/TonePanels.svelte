<!-- The tones in a row for each syllable, with a button below; for wide screens. -->
<script lang="ts">
  import { stateOf, TONE_LOOKS, type Syllable } from '@/lib/tones/answers'
  import { hotkey } from '@/lib/shortcuts'
  import { TONE_NAMES, type Tone } from '@/lib/tones/tones'
  import MainButton from './MainButton.svelte'
  import ToneLabel from './ToneLabel.svelte'

  interface Props {
    syllables: Syllable[]
    isAnswered: boolean
    nextLabel: string
    onChoose: (index: number, tone: Tone) => void
    onNext: () => void
  }
  let { syllables, isAnswered, nextLabel, onChoose, onNext }: Props = $props()

  /** The digits choose the tone of this syllable. */
  const next = $derived(syllables.findIndex(({ chosen }) => chosen === null))
</script>

<div class="grid w-full max-w-sm gap-3">
  {#each syllables as syllable, index (index)}
    <div class="grid gap-1.5" role="group" aria-label={syllable.label}>
      <p class="text-sm opacity-70">{syllable.label}</p>
      <div class="grid auto-cols-fr grid-flow-col gap-2">
        {#each syllable.tones as tone (tone)}
          {const state = $derived(stateOf(tone, syllable))}
          <button
            type="button"
            class={[
              'flex h-16 min-w-0 flex-col items-center justify-center gap-1 rounded-lg transition-[background-color,opacity] duration-150 enabled:hover:tint-12 motion-reduce:transition-none',
              TONE_LOOKS[state],
            ]}
            disabled={isAnswered}
            aria-pressed={syllable.chosen === tone}
            aria-label={TONE_NAMES[tone]}
            {...index === next ? hotkey(String(tone)) : {}}
            onclick={() => onChoose(index, tone)}
          >
            <ToneLabel {tone} {state} />
          </button>
        {/each}
      </div>
    </div>
  {/each}
  <MainButton isShown={isAnswered} onclick={onNext}>{nextLabel}</MainButton>
</div>
