<!-- One answer to choose in a training. The parent gives it its size. -->
<script lang="ts" module>
  export type AnswerState = 'right' | 'wrong' | 'chosen' | null
</script>

<script lang="ts">
  import { hotkey } from '@/lib/shortcuts'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import Check from '@lucide/svelte/icons/check'
  import X from '@lucide/svelte/icons/x'
  import type { Snippet } from 'svelte'

  interface Props {
    state: AnswerState
    /** If the content is read out badly, such as with pinyin above it. */
    label?: string
    /** If several can be chosen. */
    isPressed?: boolean
    /** A tap does nothing any more. */
    isOver?: boolean
    /** To step back behind the right and the wrong one. */
    isDimmed?: boolean
    /** Too small for a mark inside, which is then on its corner. */
    isSmall?: boolean
    /** The key that chooses it. */
    key?: string
    class?: CustomElement['class']
    onclick: () => void
    children: Snippet
  }
  let {
    state,
    label,
    isPressed,
    isOver = false,
    isDimmed = false,
    isSmall = false,
    key,
    class: className,
    onclick,
    children,
  }: Props = $props()

  const LOOKS = {
    right: 'bg-success-500/25 ring-success-400',
    wrong: 'bg-error-500/25 ring-error-400',
    chosen: 'bg-primary-500/25 ring-primary-400',
  }
  const MARKS = {
    right: { Icon: Check, color: 'text-success-300' },
    wrong: { Icon: X, color: 'text-error-300' },
  }
  const mark = $derived(state && state !== 'chosen' ? MARKS[state] : null)
</script>

<button
  type="button"
  class={[
    'relative flex items-center rounded-lg ring-1 ring-inset transition-colors duration-150 motion-reduce:transition-none',
    state ? LOOKS[state] : 'bg-surface-500/10 ring-surface-300-700',
    isDimmed && !state && 'opacity-50',
    className,
  ]}
  aria-label={label}
  aria-pressed={isPressed}
  aria-disabled={isOver}
  {...key ? hotkey(key) : {}}
  {onclick}
>
  {@render children()}
  {#if mark}
    <mark.Icon
      class={[
        'absolute',
        mark.color,
        isSmall
          ? '-top-1.5 -right-1.5 size-4 rounded-full bg-surface-100-900'
          : 'top-1.5 right-1.5 size-5',
      ]}
      aria-label={state}
    />
  {/if}
</button>
