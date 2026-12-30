<!-- Goals for the situation whose words AI suggested. A tap on one has its mission written. -->
<script lang="ts">
  import AiProblem from '@/components/AiProblem.svelte'
  import MissionList from '@/components/MissionList.svelte'
  import SearchModeSwitch from '@/components/SearchModeSwitch.svelte'
  import { toaster } from '@/components/Toaster.svelte'
  import type { MissionGoal } from '@/lib/missions/mission'
  import { hasRecognition } from '@/lib/speech/speech-recognition'
  import {
    askForGoals,
    chooseMicrophone,
    dismissMissionAsking,
    missionAsking,
    missionGoals,
    prefersMicrophone,
    writeMission,
  } from '@/stores/missions'
  import { suggestion } from '@/stores/suggested-words'
  import ArrowLeft from '@lucide/svelte/icons/arrow-left'
  import Bot from '@lucide/svelte/icons/bot'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import Sparkles from '@lucide/svelte/icons/sparkles'
  import { push, replace } from 'svelte-spa-router'

  let chosen = $state.raw<MissionGoal | null>(null)
  let isHere = true

  const scene = $derived(suggestion.value)
  const goals = $derived(
    missionGoals.value?.situation === scene?.situation
      ? (missionGoals.value?.goals ?? [])
      : [],
  )
  const asking = $derived(missionAsking.value)

  async function start(goal: MissionGoal) {
    if (!scene || asking.isBusy) return
    chosen = goal
    const mission = await writeMission(scene, goal)
    chosen = null
    const open = () => push(`/lists/mission/${mission?.id}`)
    if (isHere) {
      if (mission) open()
    } else if (mission)
      toaster.success({
        title: 'Your mission is ready',
        action: { label: 'Open', onClick: open },
      })
    else if (missionAsking.value.error)
      toaster.error({
        title: 'No mission',
        description: missionAsking.value.error,
      })
  }

  // the words are gone after a restart
  if (!suggestion.value) replace('/lists/suggest')

  $effect(() => () => {
    isHere = false
    dismissMissionAsking()
  })
</script>

<div class="mx-auto flex h-full max-w-md flex-col overflow-y-auto px-4 pb-4">
  <div class="-ml-3 flex items-center gap-1 pt-1">
    <button
      type="button"
      class="btn-icon size-11 shrink-0"
      aria-label="Back to the words"
      onclick={() => push('/lists/suggest')}
    >
      <ArrowLeft class="size-5" />
    </button>
    <h1 class="page-title">Mission</h1>
  </div>
  <div class="animate-rise-in grid grid-cols-[minmax(0,1fr)] gap-4">
    <p>
      Choose a goal. You read a short dialogue, then reach the goal in a
      role-play of about six answers.
    </p>
    {#if hasRecognition()}
      <section class="grid gap-2">
        <h2 class="heading">How you answer</h2>
        <SearchModeSwitch
          isWide
          value={prefersMicrophone.value ? 'speech' : 'typing'}
          options={[
            { value: 'typing', label: 'Typing' },
            { value: 'speech', label: 'Microphone' },
          ]}
          onChange={(mode) => chooseMicrophone(mode === 'speech')}
        />
        {#if prefersMicrophone.value}
          <p class="animate-rise-in text-sm text-surface-300">
            The browser writes down what you say, and may send the recording to
            its maker. You can change the text before you send it.
          </p>
        {/if}
      </section>
    {/if}
    {#if goals.length}
      <ul class="grid grid-cols-[minmax(0,1fr)] gap-2">
        {#each goals as goal (goal.goal)}
          <li class="animate-rise-in">
            <button
              type="button"
              class="flex min-h-16 w-full items-center gap-2 rounded-lg bg-surface-500/10 py-2 pl-3.5 text-left transition-opacity duration-150 disabled:opacity-60 motion-reduce:transition-none"
              disabled={asking.isBusy}
              onclick={() => start(goal)}
            >
              <span class="min-w-0 flex-1">
                <span class="block">{goal.goal}</span>
                <span class="block text-sm text-secondary-300">
                  You talk to {goal.partner}
                </span>
              </span>
              <span class="flex size-11 items-center justify-center">
                {#if chosen === goal}
                  <Bot
                    class="size-5 animate-pulse text-violet-300 motion-reduce:animate-none"
                  />
                {:else}
                  <ChevronRight class="size-5 opacity-60" />
                {/if}
              </span>
            </button>
          </li>
        {/each}
      </ul>
    {/if}
    <AiProblem status={asking} />
    {#if asking.isBusy}
      <p
        class="flex min-h-11 items-center justify-center gap-2 text-sm"
        role="status"
      >
        <Bot
          class="size-4 animate-pulse text-violet-300 motion-reduce:animate-none"
        />
        {chosen ? 'Writing the dialogue…' : 'Looking for goals…'}
      </p>
    {:else if scene}
      <button
        type="button"
        class="btn preset-tonal h-11 justify-self-center text-sm text-violet-200"
        onclick={() => askForGoals(scene.situation)}
      >
        <Sparkles class="size-4" />
        {goals.length ? 'Other goals' : 'Suggest goals'}
      </button>
    {/if}
    <p class="text-sm opacity-60">
      Sent to AI: the situation and its words, your rough level, some words that
      you know, and what you answer in the role-play.
    </p>
    <MissionList />
  </div>
</div>
