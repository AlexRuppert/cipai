<!-- The user's own note on a card. A tap opens the form to change it; see App.svelte. -->
<script lang="ts">
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import { editNote } from '@/stores/notes'
  import { Lightbulb } from '@lucide/svelte'

  interface Props {
    flashcard: FlashcardDto.Output.Get
    /** Null offers to write one. */
    note: string | null
    class?: string
  }
  let { flashcard, note, class: className }: Props = $props()
</script>

<button
  type="button"
  class={[
    'animate-rise-in flex min-h-11 w-full items-center gap-2 py-2 text-left text-sm',
    !note && 'opacity-60',
    className,
  ]}
  aria-haspopup="dialog"
  onclick={() => editNote(flashcard)}
>
  <Lightbulb class="mt-0.5 size-4 shrink-0 self-start text-amber-200/70" />
  {#if note}
    <span class="sr-only">Change your note:</span>
    <span class="min-w-0 whitespace-pre-wrap wrap-anywhere">{note}</span>
  {:else}
    Add a note that helps you remember
  {/if}
</button>
