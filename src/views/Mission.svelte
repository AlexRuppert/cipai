<!-- A mission: an example dialogue, the role-play, then corrections. -->
<script lang="ts">
  import MainButton from '@/components/MainButton.svelte'
  import MissionLine from '@/components/MissionLine.svelte'
  import MissionResult from '@/components/MissionResult.svelte'
  import MissionTalk from '@/components/MissionTalk.svelte'
  import Notice from '@/components/Notice.svelte'
  import PracticeOptions from '@/components/PracticeOptions.svelte'
  import TrainingHeader from '@/components/TrainingHeader.svelte'
  import TrainingStep from '@/components/TrainingStep.svelte'
  import { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
  import {
    answersOf,
    chineseOf,
    MAX_ANSWERS,
    playAgain,
    stepOf,
    wordsOf,
  } from '@/lib/missions/mission'
  import { stopReading } from '@/lib/speech/tts'
  import { isFooterHidden } from '@/stores/app'
  import {
    dismissMissionAsking,
    missions,
    saveMission,
  } from '@/stores/missions'
  import { followPracticeDisplay } from '@/stores/practice-display'
  import { push, replace } from 'svelte-spa-router'

  interface Props {
    params?: { id: string }
  }
  let { params }: Props = $props()

  const words = new GrammarWords()
  followPracticeDisplay(() => words)

  const mission = $derived(missions.value.find(({ id }) => id === params?.id))
  const step = $derived(mission && stepOf(mission))
  /** A text, so that the words are not loaded again when nothing but an answer changes. */
  const chinese = $derived(mission ? chineseOf(mission) : '')

  const leave = () => push('/lists/suggest')

  function repeat() {
    if (!mission) return
    const again = playAgain(mission, crypto.randomUUID())
    saveMission(again)
    replace(`/lists/mission/${again.id}`)
  }

  // what went wrong the last time
  dismissMissionAsking()

  $effect(() => {
    if (chinese) words.load(wordsOf(chinese))
  })
  $effect(() => {
    isFooterHidden.value = !!mission
    return () => (isFooterHidden.value = false)
  })
  $effect(() => () => {
    stopReading()
    dismissMissionAsking()
  })
</script>

{#if !mission}
  <Notice
    text="This mission is no longer on this device."
    action="Words for a situation"
    onAction={leave}
  />
{:else}
  <div class="flex h-full flex-col">
    <h1 class="sr-only">Mission</h1>
    <TrainingHeader
      done={answersOf(mission)}
      total={step === 'talk' ? MAX_ANSWERS : 0}
      leaveLabel="Leave the mission"
      onLeave={leave}
    >
      <PracticeOptions />
    </TrainingHeader>
    {#if step === 'dialogue'}
      <TrainingStep label="Example dialogue">
        <div>
          <p class="text-sm">
            <span class="font-medium text-secondary-300">Your goal:</span>
            {mission.goal}
          </p>
          <p class="text-sm opacity-70">
            First read how somebody else talks to {mission.partner}.
          </p>
        </div>
        {#each mission.dialogue as line}
          <MissionLine {line} {words} isOwn={!line.isPartner} />
        {/each}
        {#snippet actions()}
          <MainButton
            onclick={() => saveMission({ ...mission, isStarted: true })}
          >
            Start the role-play
          </MainButton>
        {/snippet}
      </TrainingStep>
    {:else if step === 'talk'}
      <MissionTalk {mission} {words} />
    {:else if mission.review}
      <MissionResult
        goal={mission.goal}
        review={mission.review}
        onRepeat={repeat}
        onLeave={leave}
      />
    {/if}
  </div>
{/if}
