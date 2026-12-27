<!-- Where a list of words is pasted or opened. -->
<script lang="ts">
  import { readClipboard } from '@/lib/clipboard'
  import { decodeText, MAX_LIST_LENGTH } from '@/lib/transfer/word-list'
  import ClipboardPaste from '@lucide/svelte/icons/clipboard-paste'
  import FolderOpen from '@lucide/svelte/icons/folder-open'

  interface Props {
    initialText: string
    /** The list that gets the words, if there is one. */
    listName?: string
    onOpen: (text: string) => void
    /** Goes back to the list that is open. */
    onCancel?: () => void
  }
  let { initialText, listName, onOpen, onCancel }: Props = $props()

  // svelte-ignore state_referenced_locally -- edited here until it is opened
  let text = $state<string>(initialText)
  let message = $state<string>('')
  let field = $state<HTMLTextAreaElement>()
  let picker = $state<HTMLInputElement>()

  const TOO_LONG = `This list is too long. Use at most ${MAX_LIST_LENGTH.toLocaleString('en')} characters at once.`

  function open(input: string) {
    if (input.length > MAX_LIST_LENGTH) message = TOO_LONG
    else if (input.trim()) onOpen(input)
    else message = 'There is no text in it.'
  }

  async function openFile() {
    const file = picker?.files?.[0]
    if (!file || !picker) return
    message = ''
    // no character takes more than four bytes
    if (file.size > MAX_LIST_LENGTH * 4) {
      message = TOO_LONG
    } else {
      try {
        open(decodeText(new Uint8Array(await file.arrayBuffer())))
      } catch {
        message = 'The file could not be read.'
      }
    }
    // so that the same file can be chosen again
    picker.value = ''
  }

  async function paste() {
    const pasted = await readClipboard(field)
    if (pasted) open(pasted)
  }
</script>

<form
  class="animate-rise-in mx-auto flex h-full w-full max-w-2xl flex-col gap-3 p-3"
  onsubmit={(event) => {
    event.preventDefault()
    open(text)
  }}
>
  <div>
    <h1 class="text-lg font-medium">
      {listName ? `Add words to “${listName}”` : 'Import a list of words'}
    </h1>
    <p class="text-sm opacity-70">
      One word per line, with pinyin and meaning if you have them. Text files
      from Anki work too. A line such as “# Lesson 1” begins a section.
      {listName ? '' : 'Nothing is added yet.'}
    </p>
  </div>
  <textarea
    bind:this={field}
    bind:value={text}
    oninput={() => (message = '')}
    class="textarea min-h-32 flex-1 resize-none text-lg"
    lang="zh"
    aria-label="List of words"
    placeholder={'你好\n东西, dōngxi, thing\n长城 the Great Wall'}
    autocapitalize="off"
    autocomplete="off"
    spellcheck="false"></textarea>
  <p class="text-sm text-amber-300 empty:hidden" role="status">{message}</p>
  <input
    bind:this={picker}
    type="file"
    accept=".txt,.tsv,.csv,text/plain,text/csv,text/tab-separated-values"
    class="hidden"
    aria-label="List of words as a file"
    onchange={openFile}
  />
  <div class="flex gap-2">
    {#if onCancel}
      <button
        type="button"
        class="btn preset-tonal h-11 px-3"
        onclick={onCancel}
      >
        Cancel
      </button>
    {/if}
    <button
      type="button"
      class="btn preset-tonal h-11 px-3"
      onclick={() => picker?.click()}
    >
      <FolderOpen class="size-4" />
      File
    </button>
    {#if text.trim()}
      <button
        type="submit"
        class="btn preset-filled-primary-500 h-11 min-w-0 flex-1"
      >
        {listName ? 'Add to the list' : 'Look up'}
      </button>
    {:else}
      <button
        type="button"
        class="btn preset-filled-primary-500 h-11 min-w-0 flex-1"
        onclick={paste}
      >
        <ClipboardPaste class="size-4" />
        Paste
      </button>
    {/if}
  </div>
</form>
