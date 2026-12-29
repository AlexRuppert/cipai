<!-- Settings that belong together. The SectionNav of the screen lists them by their titles. -->
<script lang="ts">
  import type { LucideIcon } from '@lucide/svelte'
  import type { Snippet } from 'svelte'

  interface Props {
    title: string
    icon: LucideIcon
    children: Snippet
  }
  let { title, icon: Icon, children }: Props = $props()
</script>

<article
  data-section={title}
  class="card preset-filled-surface-100-900 scroll-mt-15 rounded-lg p-4"
>
  <header class="mb-3 flex items-center gap-2">
    <Icon class="size-5 text-(--screen)" />
    <h2 class="heading">{title}</h2>
  </header>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-3">
    {@render children()}
  </div>
</article>
