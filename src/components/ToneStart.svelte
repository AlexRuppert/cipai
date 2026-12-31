<!-- Before a round of the tone training: the progress, and one button to start. -->
<script lang="ts">
  import type { Skill } from '@/lib/tones/settings'
  import { countGroups, type Sound } from '@/lib/tones/training'
  import { groupNames, WORDING } from '@/lib/tones/wording'
  import { isBeginner } from '@/lib/training/rounds'
  import { toneProgress } from '@/stores/tones'
  import ToneOverview from './ToneOverview.svelte'
  import TrainingStart from './TrainingStart.svelte'

  interface Props {
    skill: Skill
    onSelect: (sound: Sound) => void
    onStart: () => void
  }
  let { skill, onSelect, onStart }: Props = $props()

  const progress = $derived(toneProgress[skill])
  const training = $derived(progress.training)
  const wording = $derived(WORDING[skill])
</script>

<TrainingStart
  intro={isBeginner(training)
    ? `${wording.intro} The words come from your library first.`
    : undefined}
  group={training.group}
  names={groupNames(skill)}
  counts={countGroups(training)}
  what="tones"
  onAll={() => progress.saveGroup('all')}
  {onStart}
>
  <ToneOverview unknown={wording.unknown} {training} {onSelect} />
</TrainingStart>
