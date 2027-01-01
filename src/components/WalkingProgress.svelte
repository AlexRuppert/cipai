<!--
  Which item is heard, and behind it how much is created already, as in a video player. With `onSeek`, a tap or
  a finger on the bar goes to another item.
-->
<script lang="ts">
  import { indexAt, shareOf } from '@/lib/walking/seek'

  interface Props {
    /** The item that is heard or comes next, from 0. */
    position?: number
    /** Up to which item, with the share of the one that is being created, such as 3.5. */
    created: number
    total: number
    /** Such as "Word". */
    what: string
    /** After the finger was lifted. */
    onSeek?: (index: number) => void
  }
  let { position = 0, created, total, what, onSeek }: Props = $props()

  /** Where the finger is, while it moves. */
  let wanted = $state<number | null>(null)
  let bar = $state<HTMLElement>()
  const shown = $derived(wanted ?? position)
  const createdShare = $derived(
    onSeek ? shareOf(created - 1, total) : total ? created / total : 0,
  )
  const isReady = $derived(Math.floor(created) > position)

  function follow(event: PointerEvent) {
    if (!bar) return
    const { left, width } = bar.getBoundingClientRect()
    wanted = indexAt(event.clientX, left, width, total)
  }
  function begin(event: PointerEvent & { currentTarget: HTMLElement }) {
    if (!onSeek || event.button) return
    event.currentTarget.setPointerCapture(event.pointerId)
    follow(event)
  }
  function finish() {
    if (wanted !== null) onSeek?.(wanted)
    wanted = null
  }
</script>

<div class="w-full">
  {#if onSeek}
    <p class="text-center text-lg tabular-nums">
      {what}
      {shown + 1} of {total}
    </p>
  {/if}
  <!-- the finger needs more height than the bar has; `touch-none` keeps the page from scrolling instead -->
  <div
    class={[
      'relative flex items-center',
      onSeek ? 'h-11 cursor-pointer touch-none px-2' : 'h-4',
    ]}
    role="presentation"
    onpointerdown={begin}
    onpointermove={(event) => wanted !== null && follow(event)}
    onpointerup={finish}
    onpointercancel={() => (wanted = null)}
  >
    <div
      bind:this={bar}
      class="relative h-1.5 grow rounded-full bg-surface-500/30"
      aria-hidden="true"
    >
      <div
        class="absolute inset-y-0 left-0 rounded-full bg-secondary-500/40 transition-[width] duration-300 motion-reduce:transition-none"
        style:width={`${createdShare * 100}%`}
      ></div>
      {#if onSeek}
        {const place = $derived(`${shareOf(shown, total) * 100}%`)}
        <div
          class="absolute inset-y-0 left-0 rounded-full bg-secondary-500"
          style:width={place}
        ></div>
        <div
          class={[
            'absolute top-1/2 size-4 -translate-1/2 rounded-full bg-secondary-500 transition-transform duration-150 motion-reduce:transition-none',
            wanted !== null && 'scale-150',
          ]}
          style:left={place}
        ></div>
      {/if}
    </div>
    {#if onSeek}
      <!-- for the keyboard and screen readers; Safari moves its own slider only by the small knob -->
      <input
        type="range"
        class="peer pointer-events-none absolute inset-0 opacity-0"
        aria-label={`${what} to hear`}
        aria-valuetext={`${what} ${shown + 1} of ${total}`}
        min="0"
        max={total - 1}
        value={shown}
        disabled={total < 2}
        onchange={(event) => onSeek(event.currentTarget.valueAsNumber)}
      />
      <span
        class="pointer-events-none absolute inset-0 hidden rounded-lg outline-2 outline-primary-500 peer-focus-visible:block"
      ></span>
    {/if}
  </div>
  <!-- it stays once all are there, so that nothing moves -->
  <p class="text-center text-sm tabular-nums">
    {#if created >= total}
      All sounds are ready
    {:else if isReady}
      Sounds ready up to {what.toLowerCase()} {Math.floor(created)} of {total}
    {:else}
      Creating the sounds…
    {/if}
  </p>
</div>
