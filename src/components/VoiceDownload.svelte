<!-- Whether the natural voice is on this device, with loading, pausing and deleting it. -->
<script lang="ts">
  import {
    deleteNaturalVoice,
    downloadNaturalVoice,
    naturalVoice,
    pauseDownload,
    tryAgain,
  } from '@/stores/natural-voice'
  import Download from '@lucide/svelte/icons/download'
  import Pause from '@lucide/svelte/icons/pause'
  import Trash2 from '@lucide/svelte/icons/trash-2'
  import ConfirmButton from './ConfirmButton.svelte'

  const { files, doneMB, totalMB, problem } = $derived(naturalVoice.value)
</script>

<div class="text-sm" aria-live="polite">
  {#if problem}
    <p class="mb-2">
      {problem === 'crashed'
        ? 'The natural voice is off, because the app was closed twice while it started. This device may have too little memory.'
        : 'The natural voice is off, because it failed twice.'}
    </p>
    <button type="button" class="btn preset-tonal h-11" onclick={tryAgain}>
      Try again
    </button>
  {:else if files === 'loading'}
    <div class="flex items-center gap-3">
      <div class="min-w-0 flex-1">
        <p>Loading {doneMB} of {totalMB} MB. Keep Cipai open.</p>
        <progress
          class="mt-1 h-1.5 w-full accent-secondary-500"
          aria-label="Download of the natural voice"
          value={doneMB}
          max={totalMB}
        ></progress>
      </div>
      <button
        type="button"
        class="btn preset-tonal h-11 shrink-0"
        onclick={pauseDownload}
      >
        <Pause class="size-4" /> Pause
      </button>
    </div>
  {:else if files === 'ready'}
    <div class="flex items-center justify-between gap-2">
      <p>The natural voice is on this device.</p>
      <ConfirmButton
        class="h-11 shrink-0"
        label="Delete"
        icon={Trash2}
        title="Delete the natural voice?"
        description={`This frees about ${totalMB} MB. You can download it again.`}
        confirmLabel="Delete"
        onConfirm={async () => {
          await deleteNaturalVoice()
          return true
        }}
      />
    </div>
  {:else if files !== 'unknown'}
    <button
      type="button"
      class="btn preset-filled-primary-500 h-11 w-full text-sm"
      onclick={() => void downloadNaturalVoice()}
    >
      <Download class="size-4" />
      {files === 'incomplete'
        ? `Continue the download (${doneMB} of ${totalMB} MB)`
        : `Download the natural voice (${totalMB} MB)`}
    </button>
  {/if}
</div>
