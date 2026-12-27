<!-- Loads a file and opens the share sheet, or downloads the file. -->
<script lang="ts">
  import { saveFile } from '@/lib/transfer/save-file'
  import Download from '@lucide/svelte/icons/download'

  interface Props {
    label: string
    /** Null if it failed, which was already reported. */
    load: () => Promise<File | null>
    disabled?: boolean
    class?: string
  }
  let { label, load, disabled = false, class: className }: Props = $props()

  let isLoading = $state<boolean>(false)
  /** Loaded, but the browser wants another tap before it opens the share sheet. */
  let waiting = $state.raw<File | null>(null)
  let isSaved = $state<boolean>(false)

  async function save() {
    if (isLoading) return
    isLoading = true
    isSaved = false
    const file = waiting ?? (await load())
    if (file) {
      const outcome = await saveFile(file)
      waiting = outcome === 'blocked' ? file : null
      isSaved = outcome === 'saved'
      setTimeout(() => (isSaved = false), 3000)
    }
    isLoading = false
  }
</script>

<button
  type="button"
  class={[
    'btn h-11 text-sm',
    waiting ? 'preset-filled-primary-500' : 'preset-tonal',
    className,
  ]}
  disabled={disabled || isLoading}
  onclick={save}
>
  <Download class="size-4" />
  <span aria-live="polite">
    {#if isLoading}
      Preparing the file…
    {:else if waiting}
      Ready. Tap to save
    {:else if isSaved}
      Done
    {:else}
      {label}
    {/if}
  </span>
</button>
