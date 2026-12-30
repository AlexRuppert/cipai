<!-- An entry of the More menu: an icon above a short name, three in a row. -->
<script lang="ts">
  import { hotkey } from '@/lib/shortcuts'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { Component } from 'svelte'

  interface Props extends CustomElement {
    label: string
    icon: Component<{ class?: string }>
    isActive?: boolean
    onclick: () => void
    /** Opens it while the menu is open. */
    key?: string
  }
  let {
    label,
    icon: Icon,
    isActive,
    key,
    class: className,
    ...rest
  }: Props = $props()
</script>

<button
  type="button"
  class={[
    'btn h-15 flex-col justify-center gap-1 rounded-lg px-1 py-0 text-xs',
    isActive ? 'bg-(--screen)/14' : 'hover:preset-tonal',
    className,
  ]}
  aria-current={isActive ? 'page' : undefined}
  {...key ? hotkey(key) : {}}
  {...rest}
>
  <Icon class="size-5.5 text-(--screen)" />
  {label}
</button>
