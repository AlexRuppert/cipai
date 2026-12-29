<!-- What is right, after an answer in a training. It takes the focus and scrolls into view. -->
<script lang="ts">
  import { scrollToShow, takeFocus } from '@/lib/focus'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { Snippet } from 'svelte'

  interface Props {
    /** Undefined if the user judges it. */
    isRight?: boolean
    /** After the verdict, such as what was asked. */
    note?: string
    class?: CustomElement['class']
    /** A button beside the verdict, 44 px wide. */
    corner?: Snippet
    children: Snippet
  }
  let { isRight, note, class: className, corner, children }: Props = $props()
</script>

{#if isRight === undefined}
  <section
    class={[
      'animate-rise-in grid grid-cols-[minmax(0,1fr)] gap-2 rounded-lg bg-surface-500/10 p-4 outline-none',
      className,
    ]}
    aria-label="Answer"
    tabindex="-1"
    {@attach takeFocus}
    {@attach scrollToShow}
  >
    {@render children()}
  </section>
{:else}
  <section
    class={[
      'animate-rise-in relative grid grid-cols-[minmax(0,1fr)] gap-2 rounded-lg bg-surface-500/10 p-4',
      className,
    ]}
    {@attach scrollToShow}
  >
    <h2
      class={[
        'font-medium outline-none',
        isRight ? 'text-success-300' : 'text-error-300',
        corner && 'pr-11',
      ]}
      tabindex="-1"
      {@attach takeFocus}
    >
      {isRight ? 'Right' : 'Not quite'}{note &&
        `${isRight ? ': ' : '. '}${note}`}
    </h2>
    {@render corner?.()}
    {@render children()}
  </section>
{/if}
