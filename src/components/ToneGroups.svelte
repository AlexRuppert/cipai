<!-- Which tones and pairs of tones the rounds of the tone training come from. -->
<script lang="ts">
  import { countGroups } from '@/lib/tones/training'
  import { saveToneGroup, toneTraining } from '@/stores/tones'
  import TrainingGroups from './TrainingGroups.svelte'

  interface Props {
    class?: string
  }
  let { class: className }: Props = $props()
</script>

<TrainingGroups
  label="Tones to train"
  names={{
    all: 'All',
    missed: 'Missed lately',
    learning: 'Getting there',
    new: 'Not heard yet',
  }}
  counts={countGroups(toneTraining.value)}
  group={toneTraining.value.group}
  onChoose={saveToneGroup}
  class={className}
/>
