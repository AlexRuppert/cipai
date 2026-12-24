<!-- How the training picks characters, and what the user can change about it. -->
<script lang="ts">
  import { countGroups, ROUND_LENGTH } from '@/lib/characters/training'
  import type { CharactersDto } from '@/server/api/characters/characters.schema'
  import {
    characterTraining,
    switchLeftOut,
    switchSoon,
  } from '@/stores/characters'
  import CharacterGroups from './CharacterGroups.svelte'
  import TrainingSheet from './TrainingSheet.svelte'

  interface Props {
    characters: CharactersDto.Trainable
    /** Whether a round goes on behind the sheet. */
    isInRound: boolean
    onStart: () => void
    onClose: () => void
  }
  let { characters, isInRound, onStart, onClose }: Props = $props()
</script>

<TrainingSheet
  title="Which characters are asked"
  choices={characterTraining.value}
  hasAny={countGroups(characters, characterTraining.value).all > 0}
  nameOf={(char) => char}
  rules={[
    `They come from words you reviewed or marked as known, ${ROUND_LENGTH} in a round.`,
    'Those you missed lately come most often, and those you are still learning more often than known ones.',
    'Those of the last three rounds wait, unless there are too few others.',
    'To train a certain one, tap it on the Characters screen and choose “Train soon”.',
  ]}
  {isInRound}
  onSoon={switchSoon}
  onLeaveOut={switchLeftOut}
  {onStart}
  {onClose}
>
  {#snippet groups()}<CharacterGroups {characters} />{/snippet}
</TrainingSheet>
