<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import { readAloud } from '@/lib/speech/tts'
  import Volume2 from '@lucide/svelte/icons/volume-2'

  interface Props extends CustomElement {
    charText: string
    /** Leave it out to have a single character read as it is. */
    pinyinText?: string
  }
  let { charText, pinyinText, class: className }: Props = $props()
</script>

<button
  type="button"
  class={['btn min-h-11 min-w-11 p-2', className]}
  aria-label={`Read ${charText} aloud`}
  onclick={() => {
    readAloud(charText, pinyinText)
  }}
>
  <Volume2 class="size-4" />
</button>
