<!-- How much was heard, and behind it how much is created already, as in a video player. -->
<script lang="ts">
  interface Props {
    /** How many items. */
    heard?: number
    /** With the share of the one that is being created, such as 3.5. */
    created: number
    total: number
    /** Such as "word". */
    what: string
  }
  let { heard = 0, created, total, what }: Props = $props()

  const parts = $derived([
    { amount: created, color: 'bg-secondary-500/40' },
    { amount: heard, color: 'bg-secondary-500' },
  ])
</script>

<div class="grid w-full gap-1">
  <div
    class="relative h-1.5 overflow-hidden rounded-full bg-surface-500/30"
    aria-hidden="true"
  >
    {#each parts as { amount, color } (color)}
      <div
        class={[
          'absolute inset-y-0 left-0 rounded-full transition-[width] duration-300 motion-reduce:transition-none',
          color,
        ]}
        style:width={`${total ? (amount / total) * 100 : 0}%`}
      ></div>
    {/each}
  </div>
  <!-- it stays once all are there, so that nothing moves -->
  <p class="text-center text-sm tabular-nums">
    {#if created >= total}
      All sounds are ready
    {:else if created >= 1}
      Sounds ready up to {what} {Math.floor(created)} of {total}
    {:else}
      Creating the sounds…
    {/if}
  </p>
</div>
