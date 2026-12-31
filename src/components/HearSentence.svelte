<!-- The question of an exercise that is only heard: two buttons, and help if there is nothing to hear. -->
<script lang="ts">
  import { hotkey } from '@/lib/shortcuts'
  import { awaitedText } from '@/lib/speech/tts'
  import Turtle from '@lucide/svelte/icons/turtle'
  import Volume2 from '@lucide/svelte/icons/volume-2'
  import VoiceHelp from './VoiceHelp.svelte'

  interface Props {
    /** Without a rate, it is read at the normal speed. */
    onHear: (rate?: number) => void
  }
  let { onHear }: Props = $props()

  const SLOW = 0.6
</script>

<div class="flex gap-2">
  <button
    type="button"
    class={[
      'btn preset-tonal h-14 flex-1 rounded-full text-base',
      awaitedText.value !== null && 'animate-awaited',
    ]}
    {...hotkey('P')}
    onclick={() => onHear()}
  >
    <Volume2 class="size-5" />
    Play
  </button>
  <button
    type="button"
    class="btn preset-tonal h-14 flex-1 rounded-full text-base"
    {...hotkey('L')}
    onclick={() => onHear(SLOW)}
  >
    <Turtle class="size-5" />
    Slowly
  </button>
</div>
<details class="text-sm">
  <summary class="flex min-h-11 cursor-pointer items-center">
    Nothing to hear?
  </summary>
  <VoiceHelp />
</details>
