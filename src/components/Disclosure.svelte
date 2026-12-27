<!--
  A line of a card that folds out. Its arrow is centered in the line and stands below the
  icon buttons (`size-11`) at the edge of the card, so do not build another one.
-->
<script lang="ts">
  import ChevronDown from '@lucide/svelte/icons/chevron-down'
  import type { Snippet } from 'svelte'

  interface Props {
    /** Always visible, so put what is useful here and not just a title. */
    summary: Snippet
    /** Built on first opening, and kept for the next one. */
    children: Snippet
    /** Whether it starts open. */
    open?: boolean
    /** For the text of the line. */
    class?: string
  }
  let { summary, children, open = false, class: className }: Props = $props()

  let hasOpened = $state<boolean>(false)
</script>

<details class="disclosure group" {open} ontoggle={() => (hasOpened = true)}>
  <summary
    class="flex min-h-11 cursor-pointer list-none items-center rounded-none! py-1! pr-0! pl-2! [&::-webkit-details-marker]:hidden"
  >
    <span class={['min-w-0 grow', className]}>{@render summary()}</span>
    <span class="flex w-11 shrink-0 justify-center">
      <ChevronDown
        class="size-5 opacity-60 transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
      />
    </span>
  </summary>
  {#if open || hasOpened}{@render children()}{/if}
</details>
