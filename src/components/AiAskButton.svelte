<!-- Asks AI something, in a row that is there anyway. -->
<script lang="ts">
  import { hotkey } from '@/lib/shortcuts'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import CardIcon from './CardIcon.svelte'

  interface Props {
    label: string
    /** Instead of the label, until the answer is there. */
    busyLabel?: string
    /** If the label alone does not say what it is about. */
    title?: string
    isBusy?: boolean
    /** Set once the answer is there: the button then only folds it in and out. */
    isOpen?: boolean
    class?: CustomElement['class']
    key?: string
    onclick: () => void
  }
  let {
    label,
    busyLabel = 'Thinking…',
    title,
    isBusy = false,
    isOpen,
    class: className,
    key,
    onclick,
  }: Props = $props()
</script>

<button
  type="button"
  class={[
    'flex h-11 shrink-0 items-center gap-1.5 px-2 text-violet-200 opacity-80 transition-opacity disabled:opacity-40',
    className,
  ]}
  aria-label={isBusy ? undefined : title}
  aria-expanded={isOpen}
  disabled={isBusy}
  {...key ? hotkey(key) : {}}
  {onclick}
>
  {#if isOpen === undefined}
    <CardIcon name="sparkles" class="size-4" />
  {:else}
    <CardIcon
      name="chevron-down"
      class={[
        'size-4 transition-transform duration-150 motion-reduce:transition-none',
        isOpen && 'rotate-180',
      ]}
    />
  {/if}
  {isBusy ? busyLabel : label}
</button>
