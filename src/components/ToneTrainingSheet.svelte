<!-- How the training picks tones, and what the user can change about it. -->
<script lang="ts">
  import { countGroups, nameOfSound, ROUND_LENGTH } from '@/lib/tones/training'
  import type { Skill } from '@/lib/tones/settings'
  import { WORDING } from '@/lib/tones/wording'
  import { toneProgress } from '@/stores/tones'
  import ToneGroups from './ToneGroups.svelte'
  import ToneMethod from './ToneMethod.svelte'
  import TrainingSheet from './TrainingSheet.svelte'

  interface Props {
    skill: Skill
    /** Whether a round goes on behind the sheet. */
    isInRound: boolean
    onStart: () => void
    onClose: () => void
  }
  let { skill, isInRound, onStart, onClose }: Props = $props()

  const progress = $derived(toneProgress[skill])
  const wording = $derived(WORDING[skill])
</script>

<TrainingSheet
  title="Which tones are asked"
  choices={progress.training}
  hasAny={countGroups(progress.training).all > 0}
  nameOf={nameOfSound}
  rules={[
    `A round has ${ROUND_LENGTH} words: up to two single tones first, then pairs of tones. Words from your library come first.`,
    `Tones you missed lately come most often. Those ${wording.certain} come rarely.`,
    `A group with few tones is mixed with others${skill === 'hear' ? ', because you would know the answer otherwise' : ''}.`,
    `To train certain tones, tap them in the table “${wording.overview}” and choose “Train soon”.`,
  ]}
  {isInRound}
  onSoon={progress.switchSoon}
  onLeaveOut={progress.switchLeftOut}
  {onStart}
  {onClose}
>
  {#snippet groups()}
    {#if skill === 'speak'}<ToneMethod />{/if}
    <ToneGroups {skill} />
  {/snippet}
</TrainingSheet>
