<!-- A square to draw on with one finger. -->
<script lang="ts">
  import {
    extend,
    PAD_SIZE,
    padPoint,
    visible,
    type Stroke,
  } from '@/lib/drawing/strokes'
  import type { CustomElement } from '@/lib/svelte.svelte'

  interface Props {
    strokes: readonly Stroke[]
    onStroke: (stroke: Stroke) => void
    class?: CustomElement['class']
  }
  let { strokes, onStroke, class: className }: Props = $props()

  /** The line that is being drawn, by which finger. */
  let current = $state.raw<{ id: number; stroke: Stroke } | null>(null)
  const shown = $derived(current ? [...strokes, current.stroke] : strokes)

  type PadEvent = PointerEvent & { currentTarget: SVGSVGElement }
  const pointOf = ({ clientX: x, clientY: y, currentTarget }: PadEvent) =>
    padPoint({ x, y }, currentTarget.getBoundingClientRect())

  function start(event: PadEvent) {
    if (current || !event.isPrimary || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    current = { id: event.pointerId, stroke: [pointOf(event)] }
  }
  function move(event: PadEvent) {
    if (event.pointerId !== current?.id) return
    current = { ...current, stroke: extend(current.stroke, pointOf(event)) }
  }
  function end(event: PadEvent) {
    if (event.pointerId !== current?.id) return
    const { stroke } = current
    current = null
    onStroke(stroke)
  }
</script>

<svg
  viewBox="0 0 {PAD_SIZE} {PAD_SIZE}"
  role="img"
  aria-label="Drawing pad"
  class={[
    'aspect-square touch-none rounded-lg bg-surface-50-950 ring-1 ring-surface-300-700 select-none ring-inset',
    className,
  ]}
  onpointerdown={start}
  onpointermove={move}
  onpointerup={end}
  onpointercancel={end}
>
  <path
    d="M50 4V96M4 50H96"
    class="stroke-surface-300-700"
    stroke-width="0.4"
    stroke-dasharray="2"
  />
  <g
    fill="none"
    stroke="currentColor"
    stroke-width="3.5"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    {#each shown as stroke, index (index)}
      <polyline
        points={visible(stroke)
          .map(({ x, y }) => `${x},${y}`)
          .join(' ')}
      />
    {/each}
  </g>
</svg>
