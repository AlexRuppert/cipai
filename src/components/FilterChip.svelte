<!-- A choice that is on or off. The touch area is taller than what is drawn. -->
<script lang="ts">
  import { hotkey } from '@/lib/shortcuts'
  import type { Snippet } from 'svelte'

  interface Props {
    /** Undefined for a chip that only changes or removes filters. For actions, use ActionButton. */
    isOn?: boolean
    label?: string
    /** Color of the outline while it is off. */
    color?: string
    isDisabled?: boolean
    key?: string
    onclick: () => void
    children: Snippet
  }
  let {
    isOn,
    label,
    color,
    isDisabled = false,
    key,
    onclick,
    children,
  }: Props = $props()
</script>

<button
  type="button"
  class="flex h-11 min-w-11 max-w-full shrink-0 items-center justify-center disabled:opacity-50"
  disabled={isDisabled}
  aria-pressed={isOn}
  aria-label={label}
  {...key ? hotkey(key) : {}}
  {onclick}
>
  <span
    class={[
      'flex h-8 min-w-0 items-center gap-1.5 rounded-full px-3 text-sm ring-1 ring-inset transition-colors duration-150 motion-reduce:transition-none',
      isOn
        ? 'preset-filled-primary-500 ring-transparent'
        : 'bg-surface-500/10 ring-surface-300-700',
    ]}
    style:--tw-ring-color={isOn ? undefined : color}
  >
    {@render children()}
  </span>
</button>
