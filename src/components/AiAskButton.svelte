<!-- Asks AI something, in a row that is there anyway. -->
<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import CardIcon from './CardIcon.svelte'

  interface Props {
    label: string
    /** Instead of the label, until the answer is there. */
    busyLabel?: string
    /** If the label alone does not say what it is about. */
    title?: string
    isBusy?: boolean
    class?: CustomElement['class']
    onclick: () => void
  }
  let {
    label,
    busyLabel = 'Thinking…',
    title,
    isBusy = false,
    class: className,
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
  disabled={isBusy}
  {onclick}
>
  <CardIcon name="sparkles" class="size-4" />
  {isBusy ? busyLabel : label}
</button>
