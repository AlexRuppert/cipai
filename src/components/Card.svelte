<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { Snippet } from 'svelte'
  interface Props extends CustomElement {
    children?: Snippet
    border?: boolean
    blur?: boolean
  }
  let { children, border, blur, class: className, ...rest }: Props = $props()
</script>

<div
  class={[
    'relative overflow-hidden rounded  border-surface-300-700 bg-linear-to-br shadow-xl from-surface-900 to-surface-950',
    border && 'border',
    className,
  ]}
  {...rest}
>
  <!-- Decorative background: keep it behind interactive content -->
  <div
    class={[
      'pointer-events-none absolute inset-0 opacity-25',
      !blur && 'hidden',
    ]}
    aria-hidden="true"
  >
    <div
      class="absolute -left-10 -top-10 h-44 w-44 rounded-full bg-primary-400 blur-3xl"
    ></div>
    <div
      class="absolute -bottom-20 -right-6 h-52 w-52 rounded-full bg-secondary-400 blur-3xl"
    ></div>
  </div>

  <div class="relative">
    {@render children?.()}
  </div>
</div>
