<!-- Plays the question of a listening training again, or slowly. -->
<script lang="ts">
  import { hotkey } from '@/lib/shortcuts'
  import { SLOW_RATE } from '@/lib/reader/playback'
  import { readAloud } from '@/lib/speech/tts'
  import Turtle from '@lucide/svelte/icons/turtle'
  import Volume2 from '@lucide/svelte/icons/volume-2'

  interface Props {
    text: string
    /** Space belongs to the main button. */
    isMainKeyFree: boolean
  }
  let { text, isMainKeyFree }: Props = $props()

  const hear = (rate?: number) => readAloud({ text, place: 'tones', rate })
</script>

<div class="flex items-center justify-center gap-2">
  <button
    type="button"
    class="btn-icon preset-tonal-secondary size-14 rounded-full"
    aria-label="Hear it again"
    {...hotkey(isMainKeyFree ? 'Space' : 'P', 'Hear it again')}
    onclick={() => hear()}
  >
    <Volume2 class="size-7" />
  </button>
  <button
    type="button"
    class="btn-icon preset-tonal size-12 rounded-full"
    aria-label="Hear it slowly"
    {...hotkey('L', 'Hear it slowly')}
    onclick={() => hear(SLOW_RATE)}
  >
    <Turtle class="size-5" />
  </button>
</div>
