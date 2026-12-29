<!-- The box of a popover, for use in a LazyPopup. -->
<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import { Popover } from '@skeletonlabs/skeleton-svelte'
  import type { Snippet } from 'svelte'

  interface Props {
    class?: CustomElement['class']
    children: Snippet
  }
  let { class: className, children }: Props = $props()
</script>

<Popover.Content
  class={[
    'rounded-lg border border-surface-300-700 bg-surface-50-950 shadow-lg',
    className ?? 'w-[min(20rem,calc(100vw-2rem))] p-3',
  ]}
>
  {@render children()}
</Popover.Content>
