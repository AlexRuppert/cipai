<!-- One tone or pair of tones: how well it is heard, and whether to train it. -->
<script lang="ts">
  import { nameOfSound, type Sound } from '@/lib/tones/training'
  import {
    switchToneLeftOut,
    switchToneSoon,
    toneTraining,
  } from '@/stores/tones'
  import BottomSheet from './BottomSheet.svelte'
  import TrainingChoice from './TrainingChoice.svelte'

  interface Props {
    sound: Sound
    onClose: () => void
  }
  let { sound, onClose }: Props = $props()

  const answers = $derived(toneTraining.value.answers[sound]?.slice(-5) ?? [])
</script>

<BottomSheet title={nameOfSound(sound)} {onClose}>
  <p class="pb-2 text-sm opacity-80">
    {#if answers.length}
      Right in {answers.filter((isRight) => isRight).length} of the last
      {answers.length}
      {answers.length === 1 ? 'answer' : 'answers'}.
    {:else}
      Not heard yet.
    {/if}
  </p>
  <TrainingChoice
    item={sound}
    choices={toneTraining.value}
    onSoon={switchToneSoon}
    onLeaveOut={switchToneLeftOut}
  />
  {#snippet footer()}
    <button
      type="button"
      class="btn preset-tonal h-11 flex-1 rounded-full"
      onclick={onClose}
    >
      Close
    </button>
  {/snippet}
</BottomSheet>
