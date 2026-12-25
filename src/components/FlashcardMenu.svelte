<script lang="ts">
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { isExcluded } from '@/lib/flashcard/directions'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import { editNote, noteOf } from '@/stores/notes'
  import { userSettings } from '@/stores/user-settings'
  import {
    CalendarOff,
    CalendarPlus,
    EllipsisVertical,
    Lightbulb,
    RotateCcw,
    Trash2,
  } from '@lucide/svelte'
  import { Menu } from '@skeletonlabs/skeleton-svelte'
  import ConfirmDialog, { type Confirmation } from './ConfirmDialog.svelte'
  import LazyPopup from './LazyPopup.svelte'
  import { toaster } from './Toaster.svelte'

  interface Props {
    flashcard: FlashcardDto.Output.Get
    /** After a reset, or after the word was excluded from review or included again. */
    onChanged?: (flashcard: FlashcardDto.Output.Get) => void
    onRemoved?: () => void
    class?: string
  }
  let { flashcard, onChanged, onRemoved, class: className }: Props = $props()

  const note = $derived(noteOf(flashcard))
  /** A new word has nothing to reset. */
  const canReset = $derived(flashcard.directions.some((d) => d.reps > 0))

  const isOut = $derived(isExcluded(flashcard.directions))

  /** Not confirmed first, because nothing is lost. */
  async function toggleReview() {
    const skills = isOut ? userSettings.value.newWordSkills : []
    const updated = await FlashcardsApi.setSkills(flashcard.id, skills)
    if (!updated) return
    toaster.success({
      title: skills.length ? 'Included in review' : 'Excluded from review',
      description: skills.length
        ? `${flashcard.phrase.charText} comes up again.`
        : `${flashcard.phrase.charText} stays in your library, under "Excluded".`,
    })
    onChanged?.(updated)
  }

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
    reset: confirmReset,
    remove: confirmRemove,
  }
</script>

<LazyPopup
  kind="menu"
  placement="top-end"
  onSelect={(value) => ACTIONS[value]?.()}
  class={['btn-icon size-11 shrink-0 opacity-60', className]}
  aria-label="More actions"
  title="More actions"
>
  {#snippet trigger()}<EllipsisVertical class="size-4" />{/snippet}

  <Menu.Content class="animate-rise-in">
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
    <Menu.Item value="reset" class="h-11" disabled={!canReset}>
      <RotateCcw class="size-4" />
      <Menu.ItemText>Reset…</Menu.ItemText>
    </Menu.Item>
    <Menu.Item value="remove" class="h-11 text-error-100">
      <Trash2 class="size-4" />
      <Menu.ItemText>Remove…</Menu.ItemText>
    </Menu.Item>
  </Menu.Content>
</LazyPopup>

{#if confirmation}
  <ConfirmDialog {...confirmation} onClose={() => (confirmation = null)} />
{/if}
