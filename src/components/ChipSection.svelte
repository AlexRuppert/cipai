<!-- A titled group of chips to choose from. -->
<script lang="ts">
  import type { Snippet } from 'svelte'

  interface Props {
    title: string
    children: Snippet
  }
  let { title, children }: Props = $props()
</script>

<section>
  <h2 class="heading text-sm">{title}</h2>
  <div class="flex flex-wrap gap-x-1.5" role="group" aria-label={title}>
    {@render children()}
  </div>
</section>
