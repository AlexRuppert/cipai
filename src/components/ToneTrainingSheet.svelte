<!-- How the training picks tones, and what the user can change about it. -->
<script lang="ts">
  import { countGroups, nameOfSound, ROUND_LENGTH } from '@/lib/tones/training'
  import type { Skill } from '@/lib/tones/settings'
  import { WORDING } from '@/lib/tones/wording'
  import { toneProgress } from '@/stores/tones'
  import Disclosure from './Disclosure.svelte'
  import ToneGroups from './ToneGroups.svelte'
  import ToneMethod from './ToneMethod.svelte'
  import TrainingSheet from './TrainingSheet.svelte'
  import VoiceHelp from './VoiceHelp.svelte'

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
  title="Tone training options"
  choices={progress.training}
  hasAny={countGroups(progress.training).all > 0}
  nameOf={nameOfSound}
  rules={[
    `A round has ${ROUND_LENGTH} words, those from your library first.`,
    'Up to two single tones come first, then pairs of tones.',
    `Tones you missed lately come most often. Those ${wording.certain} come rarely. The last five answers count.`,
    `A group with few tones is mixed with others${skill === 'hear' ? ', because you would know the answer otherwise' : ''}.`,
    'To train certain tones, tap them in the table on the start screen and choose “Train soon”.',
    'Two third tones in a row sound like a second and a third one, so they have no field of their own.',
  ]}
  {isInRound}
  onSoon={progress.switchSoon}
  onLeaveOut={progress.switchLeftOut}
  {onStart}
  {onClose}
>
  {#snippet groups()}
    <section>
      <h3 class="heading">Tones to train</h3>
      <ToneGroups {skill} />
    </section>
    {#if skill === 'speak'}
      <ToneMethod />
    {:else}
      <Disclosure class="text-sm">
        {#snippet summary()}Nothing to hear? Turn up the volume first.{/snippet}
        <div class="pr-2 pb-2"><VoiceHelp /></div>
      </Disclosure>
    {/if}
  {/snippet}
</TrainingSheet>
