<!-- Chooses a backup, shows what is in it and adds it to what is there. -->
<script lang="ts">
  import { count } from '@/lib/statistics/texts'
  import { readBackup, type ReadBackup } from '@/lib/transfer/backup'
  import { loadBackup } from '@/lib/transfer/files'
  import FolderOpen from '@lucide/svelte/icons/folder-open'
  import { format } from 'date-fns'

  let picker = $state<HTMLInputElement>()
  let backup = $state.raw<ReadBackup | null>(null)
  let message = $state<string>('')
  /** From 0 to 1 while it is loaded. */
  let progress = $state<number | null>(null)

  const PROBLEMS = {
    unknown: 'This file is damaged or not a backup of this app.',
    newer:
      'This backup is from a newer version of the app. Close the app and open it again to update it.',
  }

  async function openFile() {
    const file = picker?.files?.[0]
    if (!file || !picker) return
    message = ''
    backup = null
    try {
      const result = await readBackup(new Uint8Array(await file.arrayBuffer()))
      if (typeof result === 'string') message = PROBLEMS[result]
      else backup = result
    } catch {
      message = 'The file could not be read.'
    }
    // so that the same file can be chosen again
    picker.value = ''
  }

  function describe({
    added,
    updated,
    texts,
    noRoom,
    lists,
    fullLists,
    sentences,
    noRoomSentences,
    damaged,
    isComplete,
  }: Awaited<ReturnType<typeof loadBackup>>): string {
    const changes = [
      added && `${count(added, 'word')} added`,
      updated && `${count(updated, 'word')} updated`,
      texts && `${count(texts, 'text')} added`,
      lists && `${count(lists, 'list')} added`,
      sentences && `${count(sentences, 'grammar sentence')} added`,
    ].filter(Boolean)
    return [
      changes.length
        ? `${changes.join(', ')}.`
        : isComplete && 'No new words, texts or lists.',
      noRoom && `No room for ${count(noRoom, 'more text')}.`,
      fullLists && 'No room for all words of the lists.',
      noRoomSentences &&
        `No room for ${count(noRoomSentences, 'more grammar sentence')}.`,
      damaged &&
        `${count(damaged, 'damaged entry', 'damaged entries')} skipped.`,
      !isComplete && 'Not everything was loaded. Tap Load again to continue.',
    ]
      .filter(Boolean)
      .join(' ')
  }

  async function load() {
    if (!backup || progress !== null) return
    progress = 0
    message = ''
    try {
      const result = await loadBackup(backup, (share) => (progress = share))
      message = describe(result)
      if (result.isComplete) backup = null
    } finally {
      progress = null
    }
  }
</script>

<div>
  <input
    bind:this={picker}
    type="file"
    accept=".zip,.json,application/zip,application/json"
    class="hidden"
    aria-label="Backup file"
    onchange={openFile}
  />
  {#if backup}
    <div class="animate-rise-in rounded-lg preset-tonal p-3 text-sm">
      <p>
        Backup{backup.createdAt
          ? ` of ${format(backup.createdAt, 'd MMMM yyyy')}`
          : ''}: {count(backup.lists.words.length, 'word')},
        {count(backup.lists.texts.length, 'text')}.
      </p>
      {#if backup.isIncomplete}
        <p class="text-amber-300">
          A part of the file is damaged. The rest can be loaded.
        </p>
      {/if}
      <p class="opacity-70">
        Adds what is missing. Nothing in the app is deleted.
      </p>
      <div class="mt-3 flex gap-2">
        <button
          type="button"
          class="btn preset-tonal h-11 px-3"
          disabled={progress !== null}
          onclick={() => (backup = null)}
        >
          Cancel
        </button>
        <button
          type="button"
          class="btn preset-filled-primary-500 h-11 min-w-0 flex-1"
          disabled={progress !== null}
          onclick={load}
        >
          {progress === null
            ? 'Load'
            : `Loading… ${Math.round(progress * 100)}%`}
        </button>
      </div>
    </div>
  {:else}
    <button
      type="button"
      class="btn preset-tonal h-11 w-full text-sm"
      onclick={() => picker?.click()}
    >
      <FolderOpen class="size-4" /> Load a backup
    </button>
  {/if}
  <p class="mt-1 text-sm empty:hidden" role="status">{message}</p>
</div>
