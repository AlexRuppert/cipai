<!-- The end of a round of any training: how many were right, and what is worth another look. -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import TrainingStep from './TrainingStep.svelte'

  interface Props {
    title?: string
    right: number
    /** How many were answered. */
    total: number
    /** Above the rows. */
    rowsTitle?: string
    /** `li` elements; undefined if there is nothing to look at again. */
    rows?: Snippet
    children?: Snippet
    /** The main button is the last one. */
    actions: Snippet
  }
  let {
    title = 'This round',
    right,
    total,
    rowsTitle = 'Worth another look',
    rows,
    children,
    actions,
  }: Props = $props()
</script>

<TrainingStep label="Result" {actions}>
  <div>
    <h2 class="heading text-lg">{title}</h2>
    {#if total}
      <p>
        {right === total ? `All ${total} right` : `${right} of ${total} right`}
      </p>
    {/if}
  </div>
  {#if rows}
    <section class="grid grid-cols-[minmax(0,1fr)] gap-2">
      <h3 class="heading">{rowsTitle}</h3>
      <ul class="divide-y divide-surface-500/20 rounded-lg bg-surface-500/10">
        {@render rows()}
      </ul>
    </section>
  {/if}
  {@render children?.()}
</TrainingStep>
