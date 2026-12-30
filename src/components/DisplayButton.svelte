<!-- Changes how a text is shown. Flat, with a line through its icon while it is off. -->
<script lang="ts">
  import { hotkey } from '@/lib/shortcuts'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { Snippet } from 'svelte'

  interface Props {
    class?: CustomElement['class']
    isOn: boolean
    caption: string
    label: string
    title?: string
    /** Only for a button with two states. */
    isPressed?: boolean
    key: string
    onclick: () => void
    /** The icon. */
    children: Snippet
  }
  let {
    class: className,
    isOn,
    caption,
    label,
    title = label,
    isPressed,
    key,
    onclick,
    children,
  }: Props = $props()
</script>

<button
  type="button"
  class={[
    'flex h-12 min-w-0 flex-col items-center justify-center gap-0.5 text-xs whitespace-nowrap transition-colors duration-150 motion-reduce:transition-none',
    isOn ? 'text-primary-400' : 'text-surface-400',
    className,
  ]}
  aria-pressed={isPressed}
  aria-label={label}
  {...hotkey(key, title)}
  {onclick}
>
  <span class="relative">
    {@render children()}
    <span
      class={[
        'absolute top-1/2 left-1/2 h-0.5 w-6 -translate-1/2 -rotate-45 rounded-full bg-current transition-opacity duration-150 motion-reduce:transition-none',
        isOn && 'opacity-0',
      ]}
      aria-hidden="true"
    ></span>
  </span>
  {caption}
</button>
