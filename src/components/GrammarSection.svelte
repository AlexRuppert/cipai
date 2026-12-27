<!-- A part of a grammar point, with a colored heading that sets it apart from the others. -->
<script lang="ts" module>
  import BookOpen from '@lucide/svelte/icons/book-open'
  import GitCompareArrows from '@lucide/svelte/icons/git-compare-arrows'
  import LibraryBig from '@lucide/svelte/icons/library-big'
  import MessageSquareText from '@lucide/svelte/icons/message-square-text'
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert'

  /** In the order of the screen. The links to them have the same icons and colors. */
  export const GRAMMAR_SECTIONS = {
    meaning: {
      title: 'Meaning',
      icon: BookOpen,
      text: 'text-primary-200',
      band: 'bg-primary-500/20',
    },
    examples: {
      title: 'Examples',
      icon: MessageSquareText,
      text: 'text-teal-200',
      band: 'bg-teal-500/20',
    },
    words: {
      title: 'Words',
      icon: LibraryBig,
      text: 'text-sky-200',
      band: 'bg-sky-500/20',
    },
    mistakes: {
      title: 'Watch out',
      icon: TriangleAlert,
      text: 'text-orange-200',
      band: 'bg-orange-500/20',
    },
    similar: {
      title: 'Similar',
      icon: GitCompareArrows,
      text: 'text-fuchsia-200',
      band: 'bg-fuchsia-500/20',
    },
  }
  export type GrammarSectionName = keyof typeof GRAMMAR_SECTIONS
</script>

<script lang="ts">
  import type { Snippet } from 'svelte'

  interface Props {
    name: GrammarSectionName
    /** At the right of the heading. */
    action?: Snippet
    children: Snippet
  }
  let { name, action, children }: Props = $props()

  const { title, icon: Icon, text, band } = $derived(GRAMMAR_SECTIONS[name])
</script>

<!-- the margin leaves room for the links that stay at the top -->
<section
  data-section={name}
  aria-label={title}
  class="scroll-mt-16 overflow-hidden rounded-lg ring-1 ring-inset ring-surface-300-700"
>
  <div
    class={[
      'flex min-h-11 items-center justify-between gap-2 px-3 py-1',
      text,
      band,
    ]}
  >
    <h2 class="flex items-center gap-2 font-semibold">
      <Icon class="size-4 shrink-0" />
      {title}
    </h2>
    {@render action?.()}
  </div>
  <div class="px-3 py-1">{@render children()}</div>
</section>
