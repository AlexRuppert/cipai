<!-- Which characters the rounds of the character training come from. -->
<script lang="ts">
  import { countGroups } from '@/lib/characters/training'
  import type { CharactersDto } from '@/server/api/characters/characters.schema'
  import { characterTraining, saveTrainingGroup } from '@/stores/characters'
  import TrainingGroups from './TrainingGroups.svelte'

  interface Props {
    characters: CharactersDto.Trainable
    class?: string
  }
  let { characters, class: className }: Props = $props()
</script>

<TrainingGroups
  label="Characters to train"
  names={{
    all: 'All',
    missed: 'Missed lately',
    learning: 'Learning',
    new: 'Not trained yet',
  }}
  counts={countGroups(characters, characterTraining.value)}
  group={characterTraining.value.group}
  onChoose={saveTrainingGroup}
  class={className}
/>
