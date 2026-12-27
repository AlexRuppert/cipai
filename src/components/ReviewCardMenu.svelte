<!-- What can be done with a word once its answer is shown. Rare, so it waits behind one icon. -->
<script lang="ts">
  import { inPractice } from '@/lib/flashcard/directions'
  import { OFTEN_FORGOTTEN, timesForgotten } from '@/lib/flashcard/filter'
  import type { ReviewItem } from '@/lib/flashcard/review'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import { openComparison } from '@/stores/comparison'
  import { entryToCorrect, withCorrections } from '@/stores/corrections'
  import { editNote, noteOf } from '@/stores/notes'
  import CalendarOff from '@lucide/svelte/icons/calendar-off'
  import GitCompareArrows from '@lucide/svelte/icons/git-compare-arrows'
  import Lightbulb from '@lucide/svelte/icons/lightbulb'
  import Pencil from '@lucide/svelte/icons/pencil'
  import SkipForward from '@lucide/svelte/icons/skip-forward'
  import ActionMenu, { type MenuAction } from './ActionMenu.svelte'

  interface Props {
    item: ReviewItem
    onExclude?: () => void
    onSkip?: () => void
    class?: CustomElement['class']
  }
  let { item, onExclude, onSkip, class: className }: Props = $props()

  const phrase = $derived(withCorrections(item.flashcard.phrase))
  /** It helps most with a word that does not stick. The library offers it for every word. */
  const isNoteOffered = $derived(
    !noteOf(item.flashcard) &&
      timesForgotten(inPractice(item.flashcard.directions)) >= OFTEN_FORGOTTEN,
  )

  const actions = $derived.by(() => {
    const { similar } = item
    const actions: (MenuAction | false | undefined)[] = [
      onSkip && { label: 'Skip for now', icon: SkipForward, onSelect: onSkip },
      isNoteOffered && {
        label: 'Add a note…',
        icon: Lightbulb,
        onSelect: () => editNote(item.flashcard),
      },
      !!similar?.length && {
        label: 'Compare with similar words',
        icon: GitCompareArrows,
        onSelect: () => openComparison([phrase, ...similar]),
      },
      phrase.source === 'LLM' && {
        label: 'Correct this entry…',
        icon: Pencil,
        onSelect: () => (entryToCorrect.value = phrase),
      },
      onExclude && {
        label: 'Exclude from review',
        icon: CalendarOff,
        onSelect: onExclude,
      },
    ]
    return actions.filter((action) => !!action)
  })
</script>

{#if actions.length}
  <ActionMenu {actions} class={className} />
{/if}
