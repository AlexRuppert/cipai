<script lang="ts">
  import { hotkey } from '@/lib/shortcuts'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import CardIcon from './CardIcon.svelte'
  import AiTagsSheet from './AiTagsSheet.svelte'
  import CardLists from './CardLists.svelte'
  import CardTags from './CardTags.svelte'
  import CardNote from './CardNote.svelte'
  import FlashcardMenu from './FlashcardMenu.svelte'
  import KnowledgeStrip from './KnowledgeStrip.svelte'
  import PhraseCard from './PhraseCard.svelte'
  import type { TagCreateInput } from './TagsPicker.svelte'
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { createTag } from '@/stores/tags'
  import { shortDate } from '@/lib/short-date'
  import { noteOf } from '@/stores/notes'

  interface Props extends CustomElement {
    flashcard: FlashcardDto.Output.Get
    onChanged?: (flashcard: FlashcardDto.Output.Get) => void
    onRemoved?: (flashcardId: number) => void
    /** Offers to show it as a short row again. */
    onCollapse?: () => void
    /** Offers to select several words, beginning with this one. */
    onSelect?: () => void
    /** Shows the words with a tag. */
    onOpenTag?: (tag: { id: number }) => void
  }

  let {
    flashcard,
    onChanged,
    onRemoved,
    onCollapse,
    onSelect,
    onOpenTag,
    class: className,
    ...rest
  }: Props = $props()

  const note = $derived(noteOf(flashcard))

  const FADE_MS = 150
  let isLeaving = $state<boolean>(false)
  let isAskingAi = $state<boolean>(false)

  function fadeOut() {
    isLeaving = true
    setTimeout(() => onRemoved?.(flashcard.id), FADE_MS)
  }

  async function handleAssignTags(flashcardId: number, tags: { id: number }[]) {
    const updated = await FlashcardsApi.assignTags(
      flashcardId,
      tags.map((tag) => tag.id),
    )
    if (updated) onChanged?.(updated)
    return !!updated
  }

  async function handleRemoveTags(flashcardId: number, tags: { id: number }[]) {
    const updated = await FlashcardsApi.removeTags(
      flashcardId,
      tags.map((tag) => tag.id),
    )
    if (updated) onChanged?.(updated)
    return !!updated
  }

  async function handleCreateTags(tagInputs: TagCreateInput[]) {
    const createdTags = await Promise.all(
      tagInputs.map((input) => createTag(input)),
    )
    const validTags = createdTags.filter(
      (tag): tag is TagDto.Output.Get => tag !== null,
    )
    return (
      validTags.length > 0 && (await handleAssignTags(flashcard.id, validTags))
    )
  }
</script>

<div
  class={[
    'card preset-tonal rounded-lg overflow-hidden transition-opacity',
    isLeaving && 'opacity-0',
    className,
  ]}
  style:transition-duration={`${FADE_MS}ms`}
  {...rest}
>
  <PhraseCard phrase={flashcard.phrase} enableAddToLibrary={false} canCompare />
  {#if note}
    <CardNote {flashcard} {note} class="px-3" />
  {/if}
  <!-- the tags have their own line on phones -->
  <div class="flex flex-wrap items-center sm:flex-nowrap sm:gap-2">
    <KnowledgeStrip {flashcard} {onChanged} class="shrink-0" />
    <div
      class="order-last flex min-w-0 basis-full items-center px-2 sm:order-none sm:grow sm:basis-0 sm:p-0"
    >
      <!-- long names of lists leave most of the line to the tags -->
      <CardLists {flashcard} {onChanged} class="max-w-2/5 shrink-0" />
      <div class="min-w-0 flex-1">
        <CardTags
          tags={flashcard.tags}
          suggestFor={flashcard.phrase}
          onOpen={onOpenTag}
          onAssignTags={async (tags) => handleAssignTags(flashcard.id, tags)}
          onRemoveTags={async (tags) => handleRemoveTags(flashcard.id, tags)}
          onCreateTags={async (tagInputs) => handleCreateTags(tagInputs)}
        />
      </div>
      {#if onCollapse}
        <button
          type="button"
          class="btn-icon -mr-2 size-11 shrink-0 sm:mr-0"
          aria-label={`Close ${flashcard.phrase.charText}`}
          {...hotkey('Enter', 'Close')}
          aria-expanded="true"
          onclick={onCollapse}
        >
          <CardIcon name="chevron-up" class="size-5 opacity-70" />
        </button>
      {/if}
    </div>
    <span class="ml-auto text-[0.6875rem] whitespace-nowrap opacity-60">
      <span class="max-[359px]:sr-only">Added</span>
      {shortDate(flashcard.createdAt)}
    </span>
    <FlashcardMenu
      {flashcard}
      {onChanged}
      {onSelect}
      onTag={() => (isAskingAi = true)}
      onRemoved={fadeOut}
    />
  </div>
</div>

{#if isAskingAi}
  <AiTagsSheet
    phrase={flashcard.phrase}
    tags={flashcard.tags}
    onAssignTags={(tags) => handleAssignTags(flashcard.id, tags)}
    onRemoveTags={(tags) => handleRemoveTags(flashcard.id, tags)}
    onCreateTags={handleCreateTags}
    onClose={() => (isAskingAi = false)}
  />
{/if}
