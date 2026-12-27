<!--
  The user's own note on a card. Open for as long as it exists. There is one for the whole
  app, because lists destroy the cards that are scrolled away, and the text with them.
-->
<script lang="ts">
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import {
    cleanNote,
    hasMemoryAid,
    MAX_NOTE_LENGTH,
    withMemoryAid,
  } from '@/lib/flashcard/notes'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import { llmApiKey } from '@/stores/app'
  import {
    memoryAidState,
    suggestMemoryAid,
    takeMemoryAid,
  } from '@/stores/memory-aids'
  import { noteOf, rememberNote } from '@/stores/notes'
  import Sparkles from '@lucide/svelte/icons/sparkles'
  import { Dialog } from '@skeletonlabs/skeleton-svelte'
  import AiKeyNeeded from './AiKeyNeeded.svelte'
  import FormDialog from './FormDialog.svelte'
  import LoadingBar from './LoadingBar.svelte'

  interface Props {
    flashcard: FlashcardDto.Output.Get
    onClose: () => void
  }
  let { flashcard, onClose }: Props = $props()

  // svelte-ignore state_referenced_locally -- one form per card
  const opened = noteOf(flashcard)
  /** The note as last seen on the server. */
  let base = $state<string | null>(opened)
  let text = $state<string>(opened ?? '')
  let isConflict = $state<boolean>(false)
  let isSaving = $state<boolean>(false)
  let field = $state<HTMLTextAreaElement>()

  const note = $derived(cleanNote(text))
  const isChanged = $derived(note !== base)
  const left = $derived(MAX_NOTE_LENGTH - (note?.length ?? 0))

  function takeFocus(element: HTMLTextAreaElement) {
    element.focus()
    element.setSelectionRange(element.value.length, element.value.length)
  }

  const suggestion = $derived(memoryAidState(flashcard.id))
  let isOpen = true
  $effect(() => () => {
    isOpen = false
  })

  /** Into the text as it is when the answer arrives, because the user may go on typing. */
  async function suggest() {
    await suggestMemoryAid(flashcard)
    // if the form was closed, the next tap gets the answer without asking again
    const aid = isOpen && takeMemoryAid(flashcard.id)
    if (aid) text = withMemoryAid(text, aid)
  }

  /** If it fails, the form stays open with the text. */
  async function save() {
    if (isSaving || left < 0) return
    if (!isChanged) return onClose()
    isSaving = true
    const result = await FlashcardsApi.saveNote(flashcard.id, base, note)
    isSaving = false
    if (!result) return
    rememberNote(flashcard.id, result)
    if (result.isSaved) return onClose()
    base = result.note
    isConflict = true
  }
</script>

<FormDialog
  word={flashcard.phrase}
  {isChanged}
  canSave={isChanged && !isSaving && left >= 0}
  firstField={field}
  onSave={save}
  {onClose}
>
  <div class="contents" role="alert">
    {#if isConflict}
      <div
        class="animate-rise-in grid gap-2 rounded-lg bg-amber-500/15 p-3 text-sm"
      >
        <p>You changed this note on another device. It now says:</p>
        <p class="whitespace-pre-wrap wrap-anywhere">
          {base ?? '(no note)'}
        </p>
        <button type="button" class="btn preset-tonal h-11" onclick={onClose}>
          Use this instead of mine
        </button>
        <p class="opacity-70">“Save” replaces it with yours.</p>
      </div>
    {/if}
  </div>
  <label class="grid gap-1 text-sm">
    <span class="opacity-70">Your note, for example how you remember it</span>
    <textarea
      bind:this={field}
      bind:value={text}
      {@attach takeFocus}
      class="textarea resize-none text-base"
      rows={5}
      placeholder="看 = a hand over an eye"></textarea>
  </label>
  <div class="relative -my-1">
    {#if suggestion?.isLoading}<LoadingBar />{/if}
    <button
      type="button"
      class="flex h-11 items-center gap-1.5 text-violet-200 opacity-80 transition-opacity disabled:opacity-40"
      disabled={suggestion?.isLoading}
      onclick={suggest}
    >
      <Sparkles class="size-4" />
      {#if suggestion?.isLoading}
        Thinking of a memory aid…
      {:else}
        {hasMemoryAid(text) ? 'Suggest another' : 'Suggest a memory aid'}
      {/if}
    </button>
    {#if suggestion?.needsKey && !llmApiKey.value}
      <AiKeyNeeded onLeave={onClose} />
    {:else if suggestion?.error}
      <p class="animate-rise-in text-sm text-error-100" role="alert">
        {suggestion.error}
      </p>
    {/if}
  </div>
  <div class="flex gap-3 text-sm">
    <Dialog.Description class="flex-1 opacity-70">
      Only you see it, in the library and with the answer in a review.
    </Dialog.Description>
    {#if left < 100}
      <p class={left < 0 ? 'text-error-100' : 'opacity-70'} aria-live="polite">
        {left < 0 ? `${-left} too long` : `${left} left`}
      </p>
    {/if}
  </div>
</FormDialog>
