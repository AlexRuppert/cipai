<script lang="ts">
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import { EllipsisVertical, RotateCcw, Trash2 } from '@lucide/svelte'
  import { Menu, Portal } from '@skeletonlabs/skeleton-svelte'
  import ConfirmDialog, { type Confirmation } from './ConfirmDialog.svelte'

  interface Props {
    flashcard: FlashcardDto.Output.Get
    onReset?: (flashcard: FlashcardDto.Output.Get) => void
    onRemoved?: () => void
    class?: string
  }
  let { flashcard, onReset, onRemoved, class: className }: Props = $props()

  /** A new word has nothing to reset. */
  const canReset = $derived(flashcard.directions.some((d) => d.reps > 0))

  let confirmation = $state.raw<Confirmation | null>(null)

  function confirmReset() {
    let updated: FlashcardDto.Output.Get | null = null
    confirmation = {
      title: `Reset ${flashcard.phrase.charText}?`,
      description:
        'You will learn this word from the start. Its review history is deleted, and this cannot be undone. Tags stay.',
      confirmLabel: 'Reset word',
      onConfirm: async () => {
        updated = await FlashcardsApi.reset(flashcard.id)
        return updated !== null
      },
      onDone: () => updated && onReset?.(updated),
    }
  }

  function confirmRemove() {
    confirmation = {
      title: `Remove ${flashcard.phrase.charText}?`,
      description:
        'This word leaves your library. Its review history is deleted, and this cannot be undone. It stays in the dictionary.',
      confirmLabel: 'Remove word',
      onConfirm: () => FlashcardsApi.remove(flashcard.id),
      onDone: onRemoved,
    }
  }
</script>

<Menu
  positioning={{ placement: 'top-end' }}
  onSelect={({ value }) =>
    value === 'reset' ? confirmReset() : confirmRemove()}
>
  <Menu.Trigger
    class={['btn-icon size-10 shrink-0 opacity-60', className]}
    aria-label="More actions"
    title="More actions"
  >
    <EllipsisVertical class="size-4" />
  </Menu.Trigger>
  <Menu.Context>
    {#snippet children(api)}
      {#if api().open}
        <Portal>
          <Menu.Positioner>
            <Menu.Content class="animate-rise-in">
              <Menu.Item value="reset" class="h-11" disabled={!canReset}>
                <RotateCcw class="size-4" />
                <Menu.ItemText>Reset…</Menu.ItemText>
              </Menu.Item>
              <Menu.Item value="remove" class="h-11 text-error-400">
                <Trash2 class="size-4" />
                <Menu.ItemText>Remove…</Menu.ItemText>
              </Menu.Item>
            </Menu.Content>
          </Menu.Positioner>
        </Portal>
      {/if}
    {/snippet}
  </Menu.Context>
</Menu>

{#if confirmation}
  <ConfirmDialog {...confirmation} onClose={() => (confirmation = null)} />
{/if}
