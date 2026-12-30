<!-- The role-play of a mission: a chat, and below it what the user answers with. -->
<script lang="ts">
  import { definitionsOf } from '@/lib/word-lists/suggested-words'
  import { scrollToShow } from '@/lib/focus'
  import type { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
  import { answersOf, turnOf, type Mission } from '@/lib/missions/mission'
  import { keepToastsAbove } from '@/lib/toast-room'
  import {
    askForReply,
    missionAsking,
    reviewMission,
    sendAnswer,
  } from '@/stores/missions'
  import Bot from '@lucide/svelte/icons/bot'
  import AiProblem from './AiProblem.svelte'
  import BottomSheet from './BottomSheet.svelte'
  import MainButton from './MainButton.svelte'
  import MissionInput from './MissionInput.svelte'
  import MissionLine from './MissionLine.svelte'
  import WordLines from './WordLines.svelte'

  interface Props {
    mission: Mission
    words: GrammarWords
  }
  let { mission, words }: Props = $props()

  /** The line whose hint was asked for, so that the next one is hidden again. */
  let hinted = $state<number | null>(null)
  let isShowingWords = $state<boolean>(false)

  const asking = $derived(missionAsking.value)
  const turn = $derived(turnOf(mission))
  const last = $derived(mission.talk.length - 1)
  const hint = $derived(mission.talk[last]?.partner.hint)
</script>

{#snippet busy(text: string)}
  <p
    class="flex min-h-11 items-center gap-2 text-sm"
    role="status"
    {@attach scrollToShow}
  >
    <Bot
      class="size-4 animate-pulse text-violet-300 motion-reduce:animate-none"
    />
    {text}
  </p>
{/snippet}

<div
  class="min-h-0 grow overflow-y-auto overscroll-contain px-3 pb-3"
  aria-live="polite"
>
  <div class="mx-auto grid max-w-lg grid-cols-[minmax(0,1fr)] gap-2">
    {#each mission.talk as { partner, said }, index}
      <div class="grid grid-cols-[minmax(0,1fr)]" {@attach scrollToShow}>
        <MissionLine line={partner} {words} />
      </div>
      {#if said !== undefined}
        <p
          class="animate-rise-in w-fit max-w-[92%] justify-self-end rounded-2xl rounded-br-sm bg-primary-500/20 px-3 py-2 text-xl wrap-anywhere select-text"
          lang="zh"
          {@attach scrollToShow}
        >
          {said}
        </p>
      {/if}
      {#if index === last && hinted === index && hint}
        <p class="animate-rise-in text-sm" {@attach scrollToShow}>
          <span class="font-medium text-violet-200">Hint:</span>
          {hint}
        </p>
      {/if}
    {/each}
    {#if asking.isBusy}
      {@render busy(
        turn === 'partner' ? 'Answering…' : 'Looking for corrections…',
      )}
    {/if}
  </div>
</div>

<div
  class="mx-auto flex w-full max-w-lg shrink-0 flex-col gap-1 border-t border-surface-500/20 px-3 pt-2 pb-[calc(--spacing(2)+env(safe-area-inset-bottom))]"
  {@attach keepToastsAbove}
>
  <!-- here and not at the top, where the keyboard of a phone moves it out of view -->
  <p class="text-sm">
    <span class="font-medium text-secondary-300">Goal:</span>
    {mission.goal}
  </p>
  <AiProblem status={asking} />
  {#if turn === 'over'}
    <MainButton
      isDisabled={asking.isBusy}
      onclick={() => reviewMission(mission.id)}
    >
      See corrections
    </MainButton>
  {:else}
    <div class="flex items-center gap-1 text-sm">
      {#if turn === 'user' && hint}
        <button
          type="button"
          class="btn h-11 px-2 text-primary-400"
          aria-expanded={hinted === last}
          onclick={() => (hinted = hinted === last ? null : last)}
        >
          Hint
        </button>
      {/if}
      <button
        type="button"
        class="btn h-11 px-2 text-primary-400"
        onclick={() => (isShowingWords = true)}
      >
        Words
      </button>
      {#if answersOf(mission)}
        <button
          type="button"
          class="btn ml-auto h-11 px-2 text-primary-400"
          title="End the talk and see corrections"
          disabled={asking.isBusy}
          onclick={() => reviewMission(mission.id)}
        >
          Finish
        </button>
      {/if}
    </div>
    {#if turn === 'partner' && !asking.isBusy}
      <!-- it failed, or the app was closed before the answer came -->
      <MainButton onclick={() => askForReply(mission.id)}>Try again</MainButton>
    {:else}
      <MissionInput
        {mission}
        isDisabled={asking.isBusy || turn !== 'user'}
        onSend={(said, isSpoken) => sendAnswer(mission.id, said, isSpoken)}
      />
    {/if}
  {/if}
</div>

{#if isShowingWords}
  <BottomSheet
    title="Words for the situation"
    onClose={() => (isShowingWords = false)}
  >
    <ul class="divide-y divide-surface-500/20">
      {#each mission.words as word (word.charText)}
        <li class="flex min-h-14 items-center">
          <WordLines word={{ ...word, definitions: definitionsOf(word) }} />
        </li>
      {/each}
    </ul>
  </BottomSheet>
{/if}
