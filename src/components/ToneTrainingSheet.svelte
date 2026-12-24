<!-- How the training picks tones, and what the user can change about it. -->
<script lang="ts">
  import { countGroups, nameOfSound, ROUND_LENGTH } from '@/lib/tones/training'
  import {
    switchToneLeftOut,
    switchToneSoon,
    toneTraining,
  } from '@/stores/tones'
  import ToneGroups from './ToneGroups.svelte'
  import TrainingSheet from './TrainingSheet.svelte'

  interface Props {
    /** Whether a round goes on behind the sheet. */
    isInRound: boolean
    onStart: () => void
    onClose: () => void
  }
  let { isInRound, onStart, onClose }: Props = $props()
</script>

<TrainingSheet
  title="Which tones are asked"
  choices={toneTraining.value}
  hasAny={countGroups(toneTraining.value).all > 0}
  nameOf={nameOfSound}
  rules={[
    `A round has ${ROUND_LENGTH} words: up to two single tones first, then pairs of tones. Words from your library come first.`,
    'Tones you missed lately come most often. Those you hear with certainty come rarely.',
    'A group with few tones is mixed with others, because you would know the answer otherwise.',
    'To train certain tones, tap them in the table “What you hear” and choose “Train soon”.',
  ]}
  {isInRound}
  onSoon={switchToneSoon}
  onLeaveOut={switchToneLeftOut}
  {onStart}
  {onClose}
>
  {#snippet groups()}<ToneGroups />{/snippet}
</TrainingSheet>
