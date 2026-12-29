<!-- The controls for hearing a text, in one row below it. The button above the text closes them. -->
<script lang="ts">
  import type { TextPlayer } from '@/lib/speech/text-player.svelte'
  import { savedText, updateSavedText } from '@/stores/reader'
  import type { LucideIcon } from '@lucide/svelte'
  import Hourglass from '@lucide/svelte/icons/hourglass'
  import Pause from '@lucide/svelte/icons/pause'
  import Play from '@lucide/svelte/icons/play'
  import Repeat1 from '@lucide/svelte/icons/repeat-1'
  import SkipBack from '@lucide/svelte/icons/skip-back'
  import SkipForward from '@lucide/svelte/icons/skip-forward'
  import SquareSplitHorizontal from '@lucide/svelte/icons/square-split-horizontal'
  import Turtle from '@lucide/svelte/icons/turtle'
  import DisplayButton from './DisplayButton.svelte'

  interface Props {
    player: TextPlayer
  }
  let { player }: Props = $props()
</script>

{#snippet button(label: string, Icon: LucideIcon, onclick: () => void)}
  <button
    type="button"
    class="btn-icon h-12 min-w-0 flex-1"
    aria-label={label}
    title={label}
    {onclick}
  >
    <Icon class="size-5" />
  </button>
{/snippet}

<div
  class="animate-rise-in flex shrink-0 items-center border-t border-surface-300-700"
  role="group"
  aria-label="Hear the text"
>
  {@render button('Previous sentence', SkipBack, () => player.skip(-1))}
  {#if player.isPlaying}
    {@render button('Pause', Pause, () => player.pause())}
  {:else}
    {@render button('Play', Play, () => player.play())}
  {/if}
  {@render button('Next sentence', SkipForward, () => player.skip(1))}
  <DisplayButton
    class="flex-1"
    isOn={savedText.value.parts}
    isPressed={savedText.value.parts}
    caption="Parts"
    label="Each part before the whole sentence"
    onclick={() => {
      updateSavedText({ parts: !savedText.value.parts })
      player.restart()
    }}
  >
    <SquareSplitHorizontal class="size-5" />
  </DisplayButton>
  <DisplayButton
    class="flex-1"
    isOn={savedText.value.slow}
    isPressed={savedText.value.slow}
    caption="Slow"
    label="Read slowly"
    onclick={() => {
      updateSavedText({ slow: !savedText.value.slow })
      player.restart()
    }}
  >
    <Turtle class="size-5" />
  </DisplayButton>
  <DisplayButton
    class="flex-1"
    isOn={savedText.value.pauses}
    isPressed={savedText.value.pauses}
    caption="Wait"
    label="Time to repeat each sentence"
    onclick={() => updateSavedText({ pauses: !savedText.value.pauses })}
  >
    <Hourglass class="size-5" />
  </DisplayButton>
  <DisplayButton
    class="flex-1"
    isOn={player.isRepeating}
    isPressed={player.isRepeating}
    caption="Repeat"
    label="Repeat this sentence"
    onclick={() => (player.isRepeating = !player.isRepeating)}
  >
    <Repeat1 class="size-5" />
  </DisplayButton>
</div>
