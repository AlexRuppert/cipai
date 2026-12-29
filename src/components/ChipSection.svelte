<!-- A titled group of chips to choose from. -->
<script lang="ts">
  import type { Snippet } from 'svelte'

  interface Props {
    title: string
    /** What the choice does, if the title does not say it. */
    hint?: string
    /** Of the heading: 3 in a sheet, whose title is the second. */
    level?: 2 | 3
    /** At the right of the heading, such as what the choice comes to. */
    aside?: string
    children: Snippet
  }
  let { title, hint, level = 2, aside, children }: Props = $props()
</script>

<section>
  <div class="flex items-baseline justify-between gap-2">
    <svelte:element this={`h${level}`} class="heading text-sm">
      {title}
    </svelte:element>
    {#if aside}<p class="text-sm" aria-live="polite">{aside}</p>{/if}
  </div>
  {#if hint}<p class="text-xs opacity-70">{hint}</p>{/if}
  <!-- a switch is lower than a chip with its touch area, so both get the same height -->
  <div
    class="flex min-h-11 flex-wrap items-center gap-x-1.5"
    role="group"
    aria-label={title}
  >
    {@render children()}
  </div>
</section>
