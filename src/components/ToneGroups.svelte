<!-- Which tones and pairs of tones the rounds of the tone training come from. -->
<script lang="ts">
  import { countGroups } from '@/lib/tones/training'
  import type { Skill } from '@/lib/tones/settings'
  import { WORDING } from '@/lib/tones/wording'
  import { toneProgress } from '@/stores/tones'
  import TrainingGroups from './TrainingGroups.svelte'

  interface Props {
    skill: Skill
    class?: string
  }
  let { skill, class: className }: Props = $props()

  const progress = $derived(toneProgress[skill])
</script>

<TrainingGroups
  label="Tones to train"
  names={{
    all: 'All',
    missed: 'Missed lately',
    learning: 'Getting there',
    new: WORDING[skill].unknown,
  }}
  counts={countGroups(progress.training)}
  group={progress.training.group}
  onChoose={progress.saveGroup}
  class={className}
/>
