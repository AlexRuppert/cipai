<script lang="ts">
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { isExcluded, type Skill } from '@/lib/flashcard/directions'
  import { announceExcluded, announceIncluded } from '@/lib/flashcard/exclusion'
  import { skillsTurnedOn } from '@/lib/flashcard/skills'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import { editNote, noteOf } from '@/stores/notes'
  import { userSettings } from '@/stores/user-settings'
  import CalendarOff from '@lucide/svelte/icons/calendar-off'
  import CalendarPlus from '@lucide/svelte/icons/calendar-plus'
  import ChevronLeft from '@lucide/svelte/icons/chevron-left'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical'
  import Lightbulb from '@lucide/svelte/icons/lightbulb'
  import ListChecks from '@lucide/svelte/icons/list-checks'
  import RotateCcw from '@lucide/svelte/icons/rotate-ccw'
  import Sparkles from '@lucide/svelte/icons/sparkles'
  import Trash2 from '@lucide/svelte/icons/trash-2'
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert'
  import { Menu } from '@skeletonlabs/skeleton-svelte'
  import ConfirmDialog, { type Confirmation } from './ConfirmDialog.svelte'
  import LazyPopup from './LazyPopup.svelte'

  interface Props {
    flashcard: FlashcardDto.Output.Get
    /** After a reset, or after the word was excluded from review or included again. */
    onChanged?: (flashcard: FlashcardDto.Output.Get) => void
    onRemoved?: () => void
    /** Asks AI for tags for this word. */
    onTag: () => void
    /** Offers to select several words, beginning with this one. */
    onSelect?: () => void
    class?: string
  }
  let {
    flashcard,
    onChanged,
    onRemoved,
    onTag,
    onSelect,
    class: className,
  }: Props = $props()

  const note = $derived(noteOf(flashcard))
  /** A new word has nothing to reset. */
  const canReset = $derived(flashcard.directions.some((d) => d.reps > 0))

  const isOut = $derived(isExcluded(flashcard.directions))

  /** Not confirmed first, because nothing is lost. */
  async function toggleReview() {
    // the row can be gone when the user taps "Undo"
    const { id, phrase, directions } = flashcard
    const report = onChanged
    const change = async (skills: Skill[]) => {
      const updated = await FlashcardsApi.setSkills(id, skills)
      if (updated) report?.(updated)
      return !!updated
    }
    if (isOut) {
      if (await change(userSettings.value.newWordSkills))
        announceIncluded(phrase.charText)
    } else if (await change([])) {
      // the skills it had, not those for new words
      announceExcluded(phrase.charText, () =>
        change(skillsTurnedOn(directions)),
      )
    }
  }

  /** The menu shows what deletes something, instead of the everyday actions. */
  let isDangerous = $state<boolean>(false)
  let confirmation = $state.raw<Confirmation | null>(null)

  function confirmReset() {
    let updated: FlashcardDto.Output.Get | null = null
    confirmation = {
      title: `Reset ${flashcard.phrase.charText}?`,
      description:
        'You will learn this word from the start. Its review history is deleted, and this cannot be undone. Tags and your note stay.',
      confirmLabel: 'Reset word',
      onConfirm: async () => {
        updated = await FlashcardsApi.reset(flashcard.id)
        return updated !== null
      },
      onDone: () => updated && onChanged?.(updated),
    }
  }

  function confirmRemove() {
    confirmation = {
      title: `Remove ${flashcard.phrase.charText}?`,
      description: `This word leaves your library. Its review history ${note ? 'and your note are' : 'is'} deleted, and this cannot be undone. It stays in the dictionary.`,
      confirmLabel: 'Remove word',
      onConfirm: () => FlashcardsApi.remove(flashcard.id),
      onDone: onRemoved,
    }
  }

  const ACTIONS: Record<string, () => void> = {
    note: () => editNote(flashcard),
    review: toggleReview,
    tag: () => onTag(),
    select: () => onSelect?.(),
    dangerous: () => (isDangerous = true),
    everyday: () => (isDangerous = false),
    reset: confirmReset,
    remove: confirmRemove,
  }
</script>

<LazyPopup
  kind="menu"
  placement="top-end"
  onSelect={(value) => ACTIONS[value]?.()}
  onOpenChange={() => (isDangerous = false)}
  class={['btn-icon size-11 shrink-0 opacity-60', className]}
  aria-label="More actions"
  title="More actions"
>
  {#snippet trigger()}<EllipsisVertical class="size-4" />{/snippet}

  <Menu.Content class="animate-rise-in">
    {#if isDangerous}
      {@render dangerous()}
    {:else}
      {@render everyday()}
    {/if}
  </Menu.Content>
</LazyPopup>

{#snippet everyday()}
  <Menu.Item value="note" class="h-11">
    <Lightbulb class="size-4" />
    <Menu.ItemText>{note ? 'Change note…' : 'Add a note…'}</Menu.ItemText>
  </Menu.Item>
  <Menu.Item value="review" class="h-11">
    {#if isOut}
      <CalendarPlus class="size-4" />
    {:else}
      <CalendarOff class="size-4" />
    {/if}
    <Menu.ItemText>
      {isOut ? 'Include in review' : 'Exclude from review'}
    </Menu.ItemText>
  </Menu.Item>
  <Menu.Item value="tag" class="h-11 text-violet-200">
    <Sparkles class="size-4" />
    <Menu.ItemText>Tag with AI…</Menu.ItemText>
  </Menu.Item>
  {#if onSelect}
    <Menu.Item value="select" class="h-11">
      <ListChecks class="size-4" />
      <Menu.ItemText>Select</Menu.ItemText>
    </Menu.Item>
  {/if}
  <!-- apart from the others and one step further, against wrong taps -->
  <Menu.Separator class="my-2" />
  <Menu.Item value="dangerous" class="h-11" closeOnSelect={false}>
    <TriangleAlert class="size-4" />
    <Menu.ItemText>Reset or remove</Menu.ItemText>
    <ChevronRight class="ml-auto size-4 opacity-60" />
  </Menu.Item>
{/snippet}

{#snippet dangerous()}
  <Menu.Item value="reset" class="h-11" disabled={!canReset}>
    <RotateCcw class="size-4" />
    <Menu.ItemText>Reset…</Menu.ItemText>
  </Menu.Item>
  <Menu.Item value="remove" class="h-11 text-error-100">
    <Trash2 class="size-4" />
    <Menu.ItemText>Remove…</Menu.ItemText>
  </Menu.Item>
  <Menu.Separator class="my-2" />
  <!-- at the end, where the finger is, so that a double tap does no harm -->
  <Menu.Item value="everyday" class="h-11" closeOnSelect={false}>
    <ChevronLeft class="size-4" />
    <Menu.ItemText>Back</Menu.ItemText>
  </Menu.Item>
{/snippet}

{#if confirmation}
  <ConfirmDialog {...confirmation} onClose={() => (confirmation = null)} />
{/if}
