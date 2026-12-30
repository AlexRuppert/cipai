<!-- The tones in rings of the dial, from left to right. -->
<script lang="ts">
  import type { DialButton, DialRing } from '@/lib/dial'
  import {
    ringOrder,
    splitRing,
    stateOf,
    TONE_LOOKS,
    type Syllable,
    type ToneState,
  } from '@/lib/tones/answers'
  import { hotkey } from '@/lib/shortcuts'
  import { TONE_NAMES, type Tone } from '@/lib/tones/tones'
  import ArrowRight from '@lucide/svelte/icons/arrow-right'
  import Dial from './Dial.svelte'
  import ToneLabel from './ToneLabel.svelte'

  interface Props {
    syllables: Syllable[]
    isLeft: boolean
    isAnswered: boolean
    nextLabel: string
    onChoose: (index: number, tone: Tone) => void
    onNext: () => void
  }
  let { syllables, isLeft, isAnswered, nextLabel, onChoose, onNext }: Props =
    $props()

  interface Part extends DialButton {
    tone: Tone
    state: ToneState
  }

  /** The digits choose the tone of this syllable. */
  const next = $derived(syllables.findIndex(({ chosen }) => chosen === null))

  const rings = $derived<DialRing<Part>[]>(
    ringOrder(syllables.length, isLeft).map((index) => {
      const syllable = syllables[index]!
      const angles = splitRing(syllable.tones.length, isLeft)
      return {
        label: syllable.label,
        // no text: a number would look like a tone
        legClass: 'bg-surface-50-950',
        parts: syllable.tones.map((tone, i) => {
          const state = stateOf(tone, syllable)
          return {
            tone,
            state,
            label: TONE_NAMES[tone],
            ...angles[i]!,
            class: TONE_LOOKS[state],
            isPressed: syllable.chosen === tone,
            disabled: isAnswered,
            keys: index === next ? hotkey(String(tone)) : undefined,
            onclick: () => onChoose(index, tone),
          }
        }),
      }
    }),
  )
  const hub = $derived({
    label: nextLabel,
    class: isAnswered
      ? 'preset-filled-primary-500 active:brightness-125'
      : 'bg-surface-100-900',
    disabled: !isAnswered,
    keys: hotkey('Space'),
    onclick: onNext,
  })
</script>

<Dial {rings} {hub} {isLeft}>
  {#snippet content({ tone, state }: Part)}
    <ToneLabel {tone} {state} isSmall />
  {/snippet}
  {#snippet hubContent()}
    <ArrowRight class={['size-8', !isAnswered && 'opacity-30']} />
  {/snippet}
</Dial>
