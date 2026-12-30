<!-- The large button for a word that is only heard. -->
<script lang="ts">
  import { hotkey } from '@/lib/shortcuts'
  import { awaitedText } from '@/lib/speech/tts'
  import AudioLines from '@lucide/svelte/icons/audio-lines'

  interface Props {
    onPlay: () => void
  }
  let { onPlay }: Props = $props()
</script>

<button
  type="button"
  class={[
    'btn preset-tonal-secondary rounded-full size-24 mx-auto flex',
    awaitedText.value !== null && 'animate-awaited',
  ]}
  aria-label="Play audio"
  {...hotkey('P')}
  onclick={(event) => {
    event.stopPropagation() // around it, a tap can show the answer
    onPlay()
  }}
>
  <AudioLines class="size-12" />
</button>
