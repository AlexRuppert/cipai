<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import { readAloud } from '@/lib/speech/tts'
  import { Volume2 } from '@lucide/svelte'

  interface Props extends CustomElement {
    charText: string
    pinyinText: string
  }
  let { charText, pinyinText, class: className }: Props = $props()
</script>

<button
  type="button"
  class={['btn p-2', className]}
  onclick={() => {
    readAloud(charText, pinyinText)
  }}
>
  <Volume2 class="size-4" />
</button>
