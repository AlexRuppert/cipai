<script lang="ts">
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import { RotateCcw } from '@lucide/svelte'
  import ConfirmButton from './ConfirmButton.svelte'

  interface Props {
    flashcard: FlashcardDto.Output.Get
    onReset?: (flashcard: FlashcardDto.Output.Get) => void
  }
  let { flashcard, onReset }: Props = $props()

  let updated: FlashcardDto.Output.Get | null = null

  async function reset() {
    updated = await FlashcardsApi.reset(flashcard.id)
    return updated !== null
  }
</script>

<ConfirmButton
  label="Reset"
  icon={RotateCcw}
  title={`Reset ${flashcard.phrase.charText}?`}
  description="You will learn this word from the start. Its review history is deleted, and this cannot be undone. Tags stay."
  confirmLabel="Reset word"
  onConfirm={reset}
  onDone={() => updated && onReset?.(updated)}
/>
