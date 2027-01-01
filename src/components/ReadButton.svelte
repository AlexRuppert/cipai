<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import { getVoicePlace } from '@/lib/speech/place'
  import type { Place } from '@/lib/speech/voice-settings'
  import { hotkey } from '@/lib/shortcuts'
  import { awaitedText, readAloud, type Reading } from '@/lib/speech/tts'
  import CardIcon from './CardIcon.svelte'

  interface Props extends CustomElement {
    charText: string
    /** Leave it out to have a single character read as it is. */
    pinyinText?: string
    /** Only for the main word of a card or question. */
    key?: string
    /** What it is, if the screen does not say it. */
    place?: Place
    /** Instead of the pinyin and the place, if it has a voice of its own. */
    reading?: Reading
  }
  let {
    charText,
    pinyinText,
    key,
    place: own = 'words',
    reading,
    class: className,
  }: Props = $props()
  // svelte-ignore state_referenced_locally
  const place = getVoicePlace(own)
</script>

<button
  type="button"
  class={[
    'btn min-h-11 min-w-11 p-2',
    awaitedText.value === charText && 'animate-awaited',
    className,
  ]}
  aria-label={`Read ${charText} aloud`}
  {...key ? hotkey(key) : {}}
  onclick={() => {
    readAloud(reading ?? { text: charText, pinyin: pinyinText, place })
  }}
>
  <CardIcon name="volume-2" class="size-4" />
</button>
