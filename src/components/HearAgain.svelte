<!-- Plays the question of a listening training again, or slowly. Large and near the thumb. -->
<script lang="ts">
  import { SLOW_RATE } from '@/lib/reader/playback'
  import { hotkey } from '@/lib/shortcuts'
  import { awaitedText, readAloud } from '@/lib/speech/tts'
  import { toReading } from '@/stores/listening-voice'
  import Turtle from '@lucide/svelte/icons/turtle'
  import Volume2 from '@lucide/svelte/icons/volume-2'
  import type { Snippet } from 'svelte'

  interface Props {
    word: { charText: string; pinyinText: string }
    /** Of the question, for its voice. */
    draw: number
    /** Space belongs to the main button. */
    isMainKeyFree: boolean
    /** Beside the main button, where height is scarce. */
    isSmall?: boolean
    /** On the right, 56 px wide. Without it, the place stays free, so that the large button never moves. */
    children?: Snippet
  }
  let { word, draw, isMainKeyFree, isSmall = false, children }: Props = $props()

  const hear = (rate?: number) => readAloud(toReading(word, draw, rate))
</script>

<div class={['flex items-center justify-center', isSmall ? 'gap-2' : 'gap-6']}>
  <button
    type="button"
    class={[
      'btn-icon preset-tonal shrink-0 rounded-full',
      isSmall ? 'size-12' : 'size-14',
    ]}
    aria-label="Hear it slowly"
    {...hotkey('L', 'Hear it slowly')}
    onclick={() => hear(SLOW_RATE)}
  >
    <Turtle class="size-6" />
  </button>
  <button
    type="button"
    class={[
      'btn-icon preset-filled-secondary-500 shrink-0 rounded-full',
      isSmall ? 'size-16' : 'size-20',
      awaitedText.value === word.charText && 'animate-awaited',
    ]}
    aria-label="Hear it again"
    {...hotkey(isMainKeyFree ? 'Space' : 'P', 'Hear it again')}
    onclick={() => hear()}
  >
    <Volume2 class={isSmall ? 'size-8' : 'size-10'} />
  </button>
  {#if !isSmall}
    <div class="grid size-14 place-items-center">{@render children?.()}</div>
  {/if}
</div>
