<!-- Which grammar a text by AI practices: suggested, left to AI, or chosen by the user. -->
<script lang="ts">
  import { entryOf } from '@/lib/grammar/catalogue'
  import {
    pointsForLength,
    reasonFor,
    suggestionAt,
    type PointsForText,
  } from '@/lib/grammar/suggest-for-text'
  import {
    GRAMMAR_MODE_LABELS,
    GrammarModes,
    type GrammarMode,
  } from '@/lib/reader/text-wishes'
  import { grammarResults } from '@/stores/grammar-results'
  import RefreshCw from '@lucide/svelte/icons/refresh-cw'
  import ActionButton from './ActionButton.svelte'
  import ChipSection from './ChipSection.svelte'
  import GrammarWishes from './GrammarWishes.svelte'
  import SearchModeSwitch from './SearchModeSwitch.svelte'

  interface Props {
    mode: GrammarMode
    /** Of the text, which says how many points fit. */
    length: number
    /** Undefined while they are loading, null if that failed. */
    points: PointsForText | null | undefined
    /** Goes up with each tap on "Others". */
    page: number
    /** Ids for "My choice". */
    chosen: string[]
    onMode: (mode: GrammarMode) => void
    onOthers: () => void
    onRetry: () => void
    onChoose: (chosen: string[]) => void
  }
  let {
    mode,
    length,
    points,
    page,
    chosen,
    onMode,
    onOthers,
    onRetry,
    onChoose,
  }: Props = $props()

  const count = $derived(pointsForLength(length))
  const suggested = $derived(suggestionAt(points?.ids ?? [], count, page))
  const isLeftToAi = $derived(mode === 'ai' && !!points?.areLearning)
</script>

<ChipSection title="Grammar to practice">
  <SearchModeSwitch
    isWide
    value={mode}
    options={GrammarModes.map((value) => ({
      value,
      label: GRAMMAR_MODE_LABELS[value],
    }))}
    onChange={onMode}
  />
  {#if mode === 'own'}
    <div class="animate-rise-in flex w-full flex-wrap items-center gap-x-1.5">
      <GrammarWishes {chosen} onChange={onChoose} />
    </div>
  {:else if mode !== 'none'}
    <div
      class="animate-rise-in flex min-h-11 w-full items-center gap-2 text-sm"
      aria-live="polite"
    >
      {#if points === undefined}
        <p>Looking for grammar that suits you…</p>
      {:else if points === null}
        <p class="min-w-0 flex-1">Your grammar could not be loaded.</p>
        <ActionButton onclick={onRetry}>Try again</ActionButton>
      {:else if isLeftToAi}
        <p>
          AI uses what fits the text best from the grammar you are learning.
        </p>
      {:else if !suggested.length}
        <p>
          Nothing to suggest yet. Put points into learning under More, Grammar.
        </p>
      {:else}
        <div class="min-w-0 flex-1">
          {#if mode === 'ai'}
            <p>You have no grammar in learning, so it will be this:</p>
          {/if}
          <ul>
            {#each suggested as id (id)}
              <li class="animate-rise-in py-0.5">
                <span class="font-medium">{entryOf(id)?.title}</span>
                <span class="text-surface-700-300">
                  · {reasonFor(id, grammarResults.value, points.areLearning)}
                </span>
              </li>
            {/each}
          </ul>
        </div>
        {#if points.ids.length > count}
          <ActionButton label="Suggest other grammar" onclick={onOthers}>
            <RefreshCw class="size-4" />
            Others
          </ActionButton>
        {/if}
      {/if}
    </div>
  {/if}
</ChipSection>
