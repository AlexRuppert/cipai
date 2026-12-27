<!-- Where a new text is pasted, or one is changed. -->
<script lang="ts">
  import { readClipboard } from '@/lib/clipboard'
  import { MAX_TEXT_LENGTH } from '@/lib/reader/reading'
  import { MAX_TITLE_LENGTH } from '@/lib/reader/saved-text'
  import { keepDraft, readerDrafts } from '@/stores/reader-drafts'
  import ClipboardPaste from '@lucide/svelte/icons/clipboard-paste'
  import { untrack } from 'svelte'

  interface Props {
    /** The text to change, or empty for a new one. */
    initialText: string
    initialTitle?: string
    onRead: (text: string, title: string) => void
    isSaving?: boolean
    /** Goes back to where the user came from. */
    onCancel?: () => void
  }
  let {
    initialText,
    initialTitle = '',
    onRead,
    isSaving = false,
    onCancel,
  }: Props = $props()

  // svelte-ignore state_referenced_locally -- the same for as long as this is open
  const isNew = !initialText
  const initial = untrack(() =>
    isNew
      ? { ...readerDrafts.value }
      : { text: initialText, title: initialTitle },
  )
  let text = $state<string>(initial.text)
  let title = $state<string>(initial.title)
  let field = $state<HTMLTextAreaElement>()

  const length = $derived(text.trim().length)
  const format = (count: number) => count.toLocaleString('en')

  $effect(() => {
    if (isNew) keepDraft({ text, title })
  })

  async function paste() {
    const pasted = await readClipboard(field)
    if (pasted) onRead(pasted, title.trim())
  }
</script>

<form
  class="animate-rise-in mx-auto flex h-full w-full max-w-2xl flex-col gap-3 p-3"
  onsubmit={(event) => {
    event.preventDefault()
    if (length && !isSaving) onRead(text, title.trim())
  }}
>
  <div>
    <h1 class="text-lg font-medium">
      {isNew ? 'Read a Chinese text' : 'Change this text'}
    </h1>
    {#if isNew}
      <p class="text-sm opacity-70">
        A message, menu, song or article. You see which words you know, and can
        tap or add the others.
      </p>
    {/if}
  </div>
  <input
    bind:value={title}
    class="input h-11 text-base"
    type="text"
    maxlength={MAX_TITLE_LENGTH}
    aria-label="Title (optional)"
    placeholder="Title (optional)"
    autocomplete="off"
  />
  <textarea
    bind:this={field}
    bind:value={text}
    class="textarea min-h-32 flex-1 resize-none text-lg"
    lang="zh"
    aria-label="Chinese text"
    placeholder="Type or paste a text"
    autocapitalize="off"
    autocomplete="off"
    spellcheck="false"></textarea>
  {#if length > MAX_TEXT_LENGTH}
    <p class="text-sm text-amber-300" role="status">
      {format(length)} characters. Only the first {format(MAX_TEXT_LENGTH)} are read
      and saved.
    </p>
  {/if}
  <div class="flex gap-2">
    {#if onCancel}
      <button type="button" class="btn preset-tonal h-11" onclick={onCancel}>
        Cancel
      </button>
    {/if}
    {#if text.trim()}
      <button
        type="button"
        class="btn preset-tonal h-11"
        onclick={() => {
          text = ''
          field?.focus()
        }}
      >
        Clear
      </button>
      <button
        type="submit"
        class="btn preset-filled-primary-500 h-11 flex-1"
        disabled={isSaving}
      >
        {isNew ? 'Read' : 'Save'}
      </button>
    {:else}
      <button
        type="button"
        class="btn preset-filled-primary-500 h-11 flex-1"
        onclick={paste}
      >
        <ClipboardPaste class="size-4" />
        Paste
      </button>
    {/if}
  </div>
</form>
