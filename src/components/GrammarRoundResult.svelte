<!-- The end of a round of grammar: how each point went, and what the user may want to mark as known. -->
<script lang="ts">
  import { entryOf } from '@/lib/grammar/catalogue'
  import { seemsKnown } from '@/lib/grammar/results'
  import {
    changeGrammarStates,
    grammarStates,
    openGrammarPoint,
  } from '@/stores/grammar'
  import { grammarResults } from '@/stores/grammar-results'
  import Bot from '@lucide/svelte/icons/bot'
  import Check from '@lucide/svelte/icons/check'
  import CircleCheck from '@lucide/svelte/icons/circle-check'
  import X from '@lucide/svelte/icons/x'
  import { untrack, type Snippet } from 'svelte'
  import ActionButton from './ActionButton.svelte'
  import MainButton from './MainButton.svelte'
  import RoundResult from './RoundResult.svelte'

  interface Props {
    /** The points of the round, with whether all answers were right. */
    points: ReadonlyMap<string, boolean>
    /** Whether any point is left in learning. */
    canStart: boolean
    onStart: () => void
    /** Starts one with new sentences by AI. */
    onWrite: () => void
    /** What became of them. */
    writingState: Snippet
    isWriting: boolean
  }
  let { points, canStart, onStart, onWrite, writingState, isWriting }: Props =
    $props()

  /** They stay when they are marked, so that nothing moves. */
  const offered = untrack(
    () =>
      new Set(
        [...points.keys()].filter((id) => seemsKnown(grammarResults.value, id)),
      ),
  )

  const toggleKnown = (id: string, isKnown: boolean) =>
    changeGrammarStates([{ id, state: isKnown ? 'learning' : 'known' }])
</script>

<RoundResult
  right={[...points.values()].filter(Boolean).length}
  total={points.size}
  rowsTitle="Grammar points"
>
  {#snippet rows()}
    {#each points as [id, isRight] (id)}
      {const isKnown = $derived(grammarStates.value?.[id] === 'known')}
      <li class="pb-1">
        <button
          type="button"
          class="flex min-h-12 w-full items-center gap-3 px-3.5 py-2 text-left"
          onclick={() => (openGrammarPoint.value = id)}
        >
          {#if isRight}
            <Check
              class="size-5 shrink-0 text-success-300"
              aria-label="All right"
            />
          {:else}
            <X
              class="size-5 shrink-0 text-error-300"
              aria-label="Worth another look"
            />
          {/if}
          <span class="min-w-0">{entryOf(id)?.title}</span>
        </button>
        {#if offered.has(id)}
          <div
            class="flex flex-wrap items-center justify-between gap-2 pr-3.5 pb-2 pl-11.5"
          >
            <p class="text-sm" role="status">
              {isKnown ? 'Marked as known' : 'Right on two days'}
            </p>
            <ActionButton
              isDisabled={!grammarStates.value}
              onclick={() => toggleKnown(id, isKnown)}
            >
              {#if isKnown}
                Undo
              {:else}
                <CircleCheck class="size-4" />
                Mark as known
              {/if}
            </ActionButton>
          </div>
        {/if}
      </li>
    {/each}
  {/snippet}
  {#snippet actions()}
    <div class="w-full max-w-sm">{@render writingState()}</div>
    <MainButton isSecond isDisabled={!canStart || isWriting} onclick={onWrite}>
      <Bot class="size-5" />
      New sentences with my words
    </MainButton>
    <MainButton isDisabled={!canStart} onclick={onStart}>
      Another round
    </MainButton>
  {/snippet}
</RoundResult>
