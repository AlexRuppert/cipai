<script lang="ts">
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import { Trash2 } from '@lucide/svelte'
  import ConfirmButton from './ConfirmButton.svelte'

  interface Props {
    flashcard: FlashcardDto.Output.Get
    onRemoved?: (flashcardId: number) => void
  }
  let { flashcard, onRemoved }: Props = $props()
</script>

<ConfirmButton
  label="Remove"
  icon={Trash2}
  title={`Remove ${flashcard.phrase.charText}?`}
  description="This word leaves your library. Its review history is deleted, and this cannot be undone. It stays in the dictionary."
  confirmLabel="Remove word"
  onConfirm={() => FlashcardsApi.remove(flashcard.id)}
  onDone={() => onRemoved?.(flashcard.id)}
/>
