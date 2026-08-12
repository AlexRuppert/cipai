<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import { readAloud } from '@/lib/tts/tts'
  import { Speech } from '@lucide/svelte'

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
  <Speech class="size-[1em]" />
</button>

<style>
</style>
