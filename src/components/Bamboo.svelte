<!-- Bamboo that grows with the words the user has known. Decoration: the text next to it
     says the same. -->
<script lang="ts">
  import { growBamboo } from '@/lib/statistics/bamboo'

  interface Props {
    words: number
  }
  let { words }: Props = $props()

  const WIDTH = 320
  const GROUND = 116
  const SEGMENT = 10
  const MAX_GAP = 26

  const stalks = $derived(growBamboo(words))
  const gap = $derived(Math.min(MAX_GAP, (WIDTH - 30) / stalks.length))
  const thickness = $derived(Math.min(6, gap * 0.6))
  const left = $derived((WIDTH - gap * (stalks.length - 1)) / 2)

  const leaf = (x: number, y: number, side: number) =>
    `M${x} ${y}q${side * 7} -7 ${side * 14} -3q${side * -6} 6 ${side * -14} 3`
</script>

<svg
  viewBox="0 0 {WIDTH} 120"
  class="animate-rise-in w-full"
  aria-hidden="true"
>
  <path
    d="M10 {GROUND + 1}h{WIDTH - 20}"
    class="stroke-surface-500/50"
    stroke-width="2"
    stroke-linecap="round"
  />
  {#if stalks.length === 0}
    <g class="fill-emerald-400">
      <path d={leaf(WIDTH / 2, GROUND, 1)} />
      <path d={leaf(WIDTH / 2, GROUND, -1)} />
    </g>
  {/if}
  {#each stalks as segments, stalk (stalk)}
    {const x = $derived(left + stalk * gap)}
    {#each { length: segments }, i (i)}
      {const y = $derived(GROUND - (i + 1) * SEGMENT)}
      <rect
        x={x - thickness / 2}
        {y}
        width={thickness}
        height={SEGMENT - 1}
        rx="1.5"
        class={stalk % 2 ? 'fill-emerald-600' : 'fill-emerald-500'}
      />
      {#if i === segments - 1 || i % 3 === 2}
        <path
          d={leaf(x, y + 2, (i + stalk) % 2 ? 1 : -1)}
          class="fill-emerald-400"
        />
      {/if}
    {/each}
  {/each}
</svg>
