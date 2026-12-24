<!-- Where a text is pasted or changed. -->
<script lang="ts">
  import { MAX_TEXT_LENGTH } from '@/lib/reader/reading'
  import { ClipboardPaste } from '@lucide/svelte'

  interface Props {
    /** The text that is open, or empty. */
    initialText: string
    onRead: (text: string) => void
    /** Goes back to the text that is open. */
    onCancel?: () => void
  }
  let { initialText, onRead, onCancel }: Props = $props()

  // svelte-ignore state_referenced_locally -- edited here until it is read
  let text = $state<string>(initialText)
  let field = $state<HTMLTextAreaElement>()

  const length = $derived(text.trim().length)
  const format = (count: number) => count.toLocaleString('en')

  /** The browser may refuse, or ask first. The keyboard can always paste. */
  async function paste() {
    try {
      const pasted = await navigator.clipboard.readText()
      if (pasted.trim()) onRead(pasted)
      else field?.focus()
    } catch {
      field?.focus()
    }
  }
</script>

<form
  class="animate-rise-in mx-auto flex h-full w-full max-w-2xl flex-col gap-3 p-3"
  onsubmit={(event) => {
    event.preventDefault()
    if (length) onRead(text)
  }}
>
  <div>
    <h1 class="text-lg font-medium">Read a Chinese text</h1>
    <p class="text-sm opacity-70">
      A message, menu, song or article. You see which words you know, and can
      tap or add the others.
    </p>
  </div>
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
      {format(length)} characters. Only the first {format(MAX_TEXT_LENGTH)} are read.
    </p>
  {/if}
  <div class="flex gap-2">
    {#if onCancel}
      <button type="button" class="btn preset-tonal h-11" onclick={onCancel}>
        Cancel
      </button>
    {/if}
    {#if text}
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
    {:else}
      <button type="button" class="btn preset-tonal h-11" onclick={paste}>
        <ClipboardPaste class="size-4" />
        Paste
      </button>
    {/if}
    <button
      type="submit"
      class="btn preset-filled-primary-500 h-11 flex-1"
      disabled={!length}
    >
      Read
    </button>
  </div>
</form>
