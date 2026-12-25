<!-- The melody that was spoken, over the one that was expected. -->
<script lang="ts">
  interface Props {
    /** Heights from about 1 to 5 for each syllable, as is `target`. */
    curves: number[][]
    target: number[][]
    /** Whether each syllable was right. */
    isRight: boolean[]
  }
  let { curves, target, isRight }: Props = $props()

  const WIDTH = 100
  const HEIGHT = 80
  const PADDING = 8
  const y = (height: number) => {
    const inside = Math.min(5.5, Math.max(0.5, height))
    return HEIGHT - PADDING - ((inside - 0.5) * (HEIGHT - 2 * PADDING)) / 5
  }

  function pointsOf(heights: number[], index: number) {
    const start = index * WIDTH + PADDING
    const step = (WIDTH - 2 * PADDING) / (heights.length - 1)
    return heights
      .map((height, i) => `${start + i * step},${y(height)}`)
      .join(' ')
  }
</script>

<figure class="grid gap-1">
  <svg
    viewBox={`0 0 ${curves.length * WIDTH} ${HEIGHT}`}
    class="h-20 w-full rounded-lg bg-surface-500/10"
    fill="none"
    stroke="currentColor"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    {#each target as heights, index (index)}
      <polyline
        points={pointsOf(heights, index)}
        stroke-width="9"
        class="opacity-25"
      />
    {/each}
    {#each curves as heights, index (index)}
      <polyline
        points={pointsOf(heights, index)}
        stroke-width="3"
        class={isRight[index] ? 'text-success-400' : 'text-error-400'}
      />
    {/each}
  </svg>
  <figcaption class="text-center text-xs opacity-70">
    Thin: your voice. Wide: how it should be.
  </figcaption>
</figure>
