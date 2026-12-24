<!-- How much of a text is known and being learned; the text next to it says the same. -->
<script lang="ts">
  interface Props {
    known: number
    learning: number
    total: number
  }
  let { known, learning, total }: Props = $props()

  const parts = $derived([
    { amount: known, color: 'bg-emerald-400' },
    { amount: learning, color: 'bg-amber-400' },
  ])
</script>

<span
  class="flex h-2 overflow-hidden rounded-full bg-surface-500/30"
  aria-hidden="true"
>
  {#each parts as { amount, color } (color)}
    <span
      class={[
        color,
        'transition-[width] duration-300 motion-reduce:transition-none',
      ]}
      style:width={`${total ? (amount / total) * 100 : 0}%`}
    ></span>
  {/each}
</span>
