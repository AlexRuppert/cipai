<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import { pitches, type Tone } from '@/lib/tones/tones'
  import { characterDisplayOptions } from '@/stores/app'

  interface Props extends CustomElement {
    /** One for each syllable, as they are heard. */
    tones: Tone[]
    /** In the color of the text, for a background on which the colors of tones are hard to see. */
    isPlain?: boolean
  }

  let { tones, isPlain = false, class: className }: Props = $props()

  const WIDTH = 26
  const HEIGHT = 28
  const PADDING = 4
  const y = (pitch: number) =>
    HEIGHT - PADDING - ((pitch - 1) * (HEIGHT - 2 * PADDING)) / 4

  function pointsOf(heights: number[], index: number) {
    const start = index * WIDTH + PADDING
    const step = (WIDTH - 2 * PADDING) / (heights.length - 1)
    return heights
      .map((pitch, i) => `${start + i * step},${y(pitch)}`)
      .join(' ')
  }
</script>

<svg
  viewBox={`0 0 ${tones.length * WIDTH} ${HEIGHT}`}
  class={className}
  fill="none"
  stroke="currentColor"
  stroke-width="3"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  {#each pitches(tones) as heights, index (index)}
    <g
      class={isPlain
        ? undefined
        : characterDisplayOptions.value.colorTonesClasses[tones[index]!]}
    >
      {#if heights.length === 1}
        <circle
          cx={(index + 0.5) * WIDTH}
          cy={y(heights[0]!)}
          r="2.5"
          fill="currentColor"
          stroke="none"
        />
      {:else}
        <polyline points={pointsOf(heights, index)} />
      {/if}
    </g>
  {/each}
</svg>
