<!-- A button in a row above a list, also next to filters: it does something, a FilterChip is on or off. -->
<script lang="ts" module>
  /** Also for what opens a popup. */
  export const ACTION_BUTTON =
    'btn preset-tonal h-11 shrink-0 gap-1.5 px-2.5 text-sm'
</script>

<script lang="ts">
  import type { Snippet } from 'svelte'

  interface Props {
    /** If the text alone does not say enough. */
    label?: string
    isDisabled?: boolean
    onclick: () => void
    children: Snippet
  }
  let { label, isDisabled = false, onclick, children }: Props = $props()
</script>

<button
  type="button"
  class={ACTION_BUTTON}
  aria-label={label}
  disabled={isDisabled}
  {onclick}
>
  {@render children()}
</button>
