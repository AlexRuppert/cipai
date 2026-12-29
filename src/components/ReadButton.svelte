<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import { getVoicePlace } from '@/lib/speech/place'
  import { awaitedText, readAloud } from '@/lib/speech/tts'
  import CardIcon from './CardIcon.svelte'

  interface Props extends CustomElement {
    charText: string
    /** Leave it out to have a single character read as it is. */
    pinyinText?: string
  }
  let { charText, pinyinText, class: className }: Props = $props()
  const place = getVoicePlace('words')
</script>

<button
  type="button"
  class={[
    'btn min-h-11 min-w-11 p-2',
    awaitedText.value === charText && 'animate-awaited',
    className,
  ]}
  aria-label={`Read ${charText} aloud`}
  onclick={() => {
    readAloud({ text: charText, pinyin: pinyinText, place })
  }}
>
  <CardIcon name="volume-2" class="size-4" />
</button>
