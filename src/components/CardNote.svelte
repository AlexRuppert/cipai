<!-- The user's own note on a card, as one line. A tap shows all of it and the way to change it. -->
<script lang="ts">
  import { linesOf } from '@/lib/flashcard/notes'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import { editNote } from '@/stores/notes'
  import Lightbulb from '@lucide/svelte/icons/lightbulb'
  import Pencil from '@lucide/svelte/icons/pencil'
  import { aiBadge } from './InfoCard.svelte'

  interface Props {
    flashcard: FlashcardDto.Output.Get
    /** Null offers to write one. */
    note: string | null
    class?: string
  }
  let { flashcard, note, class: className }: Props = $props()

  let isExpanded = $state<boolean>(false)
</script>

{#snippet bulb()}
  <!-- lower than centered, because the bulb is heavier at the top -->
  <Lightbulb class="mt-1 size-4 shrink-0 text-amber-200/70" />
{/snippet}

<div class={['animate-rise-in flex items-start text-sm', className]}>
  {#if note}
    <button
      type="button"
      class="flex min-h-11 min-w-0 flex-1 items-start gap-2 py-3 text-left"
      aria-expanded={isExpanded}
      onclick={() => (isExpanded = !isExpanded)}
    >
      {@render bulb()}
      <span class="sr-only">Your note:</span>
      <span
        class={[
          'min-w-0',
          isExpanded ? 'whitespace-pre-wrap wrap-anywhere' : 'truncate',
        ]}
      >
        {#each linesOf(note) as { text, isAi }, index (index)}
          {index ? '\n' : ''}{#if isAi}{@render aiBadge()}{' '}{/if}{text}
        {/each}
      </span>
    </button>
    {#if isExpanded}
      <button
        type="button"
        class="btn-icon animate-rise-in size-11 shrink-0"
        aria-label="Change note"
        title="Change note"
        aria-haspopup="dialog"
        onclick={() => editNote(flashcard)}
      >
        <Pencil class="size-4 opacity-60" />
      </button>
    {/if}
  {:else}
    <button
      type="button"
      class="flex min-h-11 w-full items-start gap-2 py-3 text-left opacity-60"
      aria-haspopup="dialog"
      onclick={() => editNote(flashcard)}
    >
      {@render bulb()}
      Add a note that helps you remember
    </button>
  {/if}
</div>
