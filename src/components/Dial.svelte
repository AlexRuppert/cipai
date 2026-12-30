<!--
  A quarter circle of buttons around the corner where the thumb is: rings from the outer to
  the inner one and an optional button in the corner. It lies at the bottom of its positioned
  parent, which must reach the edge of the screen.
-->
<script lang="ts" generics="Button extends DialButton">
  import {
    DIAL_LIFT,
    DIAL_SIZE,
    dialBackground,
    dialHeight,
    dialHub,
    dialLeg,
    dialSector,
    hubLeg,
    RIM,
    ringRadii,
    type DialButton,
    type DialHub,
    type DialRing,
    type DialShape,
  } from '@/lib/dial'
  import type { Snippet } from 'svelte'

  interface Props {
    /** From the outer to the inner one. */
    rings: DialRing<Button>[]
    hub?: DialHub
    isLeft?: boolean
    content: Snippet<[Button]>
    hubContent?: Snippet
  }
  let { rings, hub, isLeft = false, content, hubContent }: Props = $props()

  const side = $derived(isLeft ? 'left' : 'right')
  /** From the bottom of the parent. */
  const above = (pixels: number) =>
    `calc(${pixels}px + env(safe-area-inset-bottom))`
  const place = (shape: DialShape) =>
    [
      `${side}:${shape.side}px`,
      `bottom:${above(shape.bottom + DIAL_LIFT)}`,
      `width:${shape.width}px`,
      `height:${shape.height}px`,
      `clip-path:path('${shape.path}')`,
    ].join(';')
  const placeLeg = (leg: { side: number; width: number }) =>
    `${side}:${leg.side}px;width:${leg.width}px;height:${above(DIAL_LIFT)}`
  const placeLabel = ({ labelX, labelY }: DialShape) =>
    `left:${labelX}px;top:${labelY}px`

  /** A click leaves the focus on the content, so that the keys keep working. */
  const keepFocus = (event: MouseEvent) => event.preventDefault()

  // the outline of a focused button would be cut off by its shape
  const PART_CLASS =
    'absolute pointer-events-auto outline-none transition-[background-color,opacity,filter] duration-150 motion-reduce:transition-none focus-visible:brightness-150'
  const LABEL_CLASS =
    'absolute flex -translate-1/2 flex-col items-center whitespace-nowrap text-sm leading-4'
  const COLOR_CLASS =
    'transition-colors duration-150 motion-reduce:transition-none'
</script>

<!-- clips the rise, which would otherwise make the page scroll -->
<div
  class={[
    'pointer-events-none absolute bottom-0 touch-manipulation overflow-hidden select-none',
    isLeft ? 'left-0' : 'right-0',
  ]}
  style:width="{DIAL_SIZE}px"
  style:height={above(dialHeight(rings.length))}
>
  <div class="animate-rise-in absolute inset-0">
    {#each rings as ring, index (ring.label)}
      {const radii = $derived(ringRadii(index, rings.length))}
      {const background = $derived(
        ring.isMarked ? 'bg-white' : 'bg-surface-50-950',
      )}
      <div role="group" aria-label={ring.label}>
        <div
          class={['absolute', COLOR_CLASS, background]}
          style={place(dialBackground(radii, isLeft))}
        ></div>
        <div
          class={['absolute bottom-0', COLOR_CLASS, background]}
          style={placeLeg(dialLeg(radii))}
          style:padding-inline="{RIM}px"
          aria-hidden="true"
        >
          <div class={['h-full', ring.legClass]}>
            <span
              class="flex items-center justify-center text-xl leading-6"
              style:height="{DIAL_LIFT}px"
            >
              {ring.legText}
            </span>
          </div>
        </div>
        {#each ring.parts as part (part.label)}
          {const shape = $derived(dialSector({ ...radii, ...part }, isLeft))}
          <button
            type="button"
            class={[PART_CLASS, 'active:brightness-150', part.class]}
            style={place(shape)}
            aria-label={part.label}
            aria-pressed={part.isPressed}
            title={part.label}
            {...part.keys}
            disabled={part.disabled}
            onmousedown={keepFocus}
            onclick={part.onclick}
          >
            <span class={LABEL_CLASS} style={placeLabel(shape)}>
              {@render content(part)}
            </span>
          </button>
        {/each}
      </div>
    {/each}
    {#if hub}
      {const shape = $derived(dialHub(isLeft))}
      <div
        class={['absolute bottom-0', COLOR_CLASS, hub.class]}
        style={placeLeg(hubLeg)}
        aria-hidden="true"
      ></div>
      <button
        type="button"
        class={[PART_CLASS, hub.class]}
        style={place(shape)}
        aria-label={hub.label}
        title={hub.label}
        {...hub.keys}
        disabled={hub.disabled}
        onmousedown={keepFocus}
        onclick={hub.onclick}
      >
        <span class={LABEL_CLASS} style={placeLabel(shape)}>
          {@render hubContent?.()}
        </span>
      </button>
    {/if}
  </div>
</div>
