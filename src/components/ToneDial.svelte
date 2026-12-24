<!-- The tones in rings around the corner where the thumb is, from left to right. -->
<script lang="ts">
  import {
    DIAL_SIZE,
    dialBackground,
    dialHub,
    dialSector,
    type DialShape,
  } from '@/lib/flashcard/rating-dial'
  import {
    ringsFor,
    splitRing,
    stateOf,
    TONE_HUB_RADIUS,
    TONE_LOOKS,
    type Syllable,
  } from '@/lib/tones/answers'
  import { TONE_NAMES, type Tone } from '@/lib/tones/tones'
  import { ArrowRight } from '@lucide/svelte'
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

  const rings = $derived(ringsFor(syllables.length, isLeft))

  const place = (shape: DialShape) =>
    [
      `${isLeft ? 'left' : 'right'}:${shape.side}px`,
      `bottom:${shape.bottom}px`,
      `width:${shape.width}px`,
      `height:${shape.height}px`,
      `clip-path:path('${shape.path}')`,
    ].join(';')
  const placeLabel = ({ labelX, labelY }: DialShape) =>
    `left:${labelX}px;top:${labelY}px`

  // the outline of a focused button would be cut off by its shape
  const PART_CLASS =
    'absolute pointer-events-auto outline-none transition-[background-color,opacity,filter] duration-150 motion-reduce:transition-none focus-visible:brightness-150'
  const LABEL_CLASS = 'absolute flex -translate-1/2 flex-col items-center'
</script>

<div
  class={[
    'pointer-events-none absolute bottom-[env(safe-area-inset-bottom)] touch-manipulation select-none',
    isLeft ? 'left-0' : 'right-0',
  ]}
  style:width="{DIAL_SIZE}px"
  style:height="{DIAL_SIZE}px"
>
  {#each syllables as syllable, index (index)}
    {const ring = $derived(rings[index]!)}
    {const parts = $derived(splitRing(syllable.tones.length, isLeft))}
    <div role="group" aria-label={syllable.label}>
      <div
        class="absolute bg-surface-50-950"
        style={place(dialBackground(ring, isLeft))}
      ></div>
      {#each syllable.tones as tone, i (tone)}
        {const shape = $derived(dialSector({ ...ring, ...parts[i]! }, isLeft))}
        {const state = $derived(stateOf(tone, syllable))}
        <button
          type="button"
          class={[PART_CLASS, TONE_LOOKS[state], 'active:brightness-150']}
          style={place(shape)}
          aria-label={TONE_NAMES[tone]}
          aria-pressed={syllable.chosen === tone}
          disabled={isAnswered}
          onclick={() => onChoose(index, tone)}
        >
          <span class={LABEL_CLASS} style={placeLabel(shape)}>
            <ToneLabel {tone} {state} isSmall />
          </span>
        </button>
      {/each}
    </div>
  {/each}
  {const hub = $derived(dialHub(isLeft, TONE_HUB_RADIUS))}
  <button
    type="button"
    class={[
      PART_CLASS,
      isAnswered
        ? 'preset-filled-primary-500 active:brightness-125'
        : 'bg-surface-100-900',
    ]}
    style={place(hub)}
    aria-label={nextLabel}
    title={nextLabel}
    disabled={!isAnswered}
    onclick={onNext}
  >
    <span class={LABEL_CLASS} style={placeLabel(hub)}>
      <ArrowRight class={['size-8', !isAnswered && 'opacity-30']} />
    </span>
  </button>
</div>
