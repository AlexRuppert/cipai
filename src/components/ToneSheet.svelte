<!-- One tone or pair of tones: how well it is known, and whether to train it. -->
<script lang="ts">
  import { nameOfSound, type Sound } from '@/lib/tones/training'
  import type { Skill } from '@/lib/tones/settings'
  import { WORDING } from '@/lib/tones/wording'
  import { toneProgress } from '@/stores/tones'
  import BottomSheet from './BottomSheet.svelte'
  import TrainingChoice from './TrainingChoice.svelte'

  interface Props {
    skill: Skill
    sound: Sound
    onClose: () => void
  }
  let { skill, sound, onClose }: Props = $props()

  const progress = $derived(toneProgress[skill])
  const answers = $derived(progress.training.answers[sound]?.slice(-5) ?? [])
</script>

<BottomSheet title={nameOfSound(sound)} {onClose}>
  <p class="pb-2 text-sm opacity-80">
    {#if answers.length}
      Right in {answers.filter((isRight) => isRight).length} of the last
      {answers.length}
      {answers.length === 1 ? 'answer' : 'answers'}.
    {:else}
      {WORDING[skill].unknown}.
    {/if}
  </p>
  <TrainingChoice
    item={sound}
    choices={progress.training}
    onSoon={progress.switchSoon}
    onLeaveOut={progress.switchLeftOut}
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
