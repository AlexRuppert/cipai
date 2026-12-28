<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { Snippet } from 'svelte'
  interface Props extends CustomElement {
    children?: Snippet
    border?: boolean
  }
  let { children, border, class: className, ...rest }: Props = $props()
</script>

<div
  class={[
    'relative overflow-hidden rounded  border-surface-300-700 bg-linear-to-br shadow-xl from-surface-900 to-surface-950',
    border && 'border',
    className,
  ]}
  {...rest}
>
  <div class="relative">
    {@render children?.()}
  </div>
</div>
