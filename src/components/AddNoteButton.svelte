<!-- Opens the form for a card that has no note yet; see App.svelte. -->
<script lang="ts">
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import { editNote } from '@/stores/notes'
  import { Lightbulb } from '@lucide/svelte'

  interface Props {
    flashcard: FlashcardDto.Output.Get
    class?: string
  }
  let { flashcard, class: className }: Props = $props()
</script>

<button
  type="button"
  class={['btn-icon size-11 shrink-0 opacity-60', className]}
  aria-label="Add a memory aid"
  title="Add a memory aid"
  aria-haspopup="dialog"
  onclick={() => editNote(flashcard)}
>
  <Lightbulb class="size-4" />
</button>
