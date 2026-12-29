<!-- What a finished session achieved, with the forgotten words for another look. A tap on a word opens its card. -->
<script lang="ts">
  import { count } from '@/lib/count'
  import { findHighlights } from '@/lib/flashcard/highlights'
  import { LEVEL_COLORS, LEVEL_NAMES } from '@/lib/flashcard/knowledge'
  import { summarize, type Session } from '@/lib/flashcard/session'
  import { withCorrection } from '@/stores/corrections'
  import { withExplanation } from '@/stores/explanations'
  import WordLines from './WordLines.svelte'
  import WordPopup from './WordPopup.svelte'

  interface Props {
    session: Session
    isPractice?: boolean
    /** Also shows what got better. */
    isEncouraging?: boolean
  }
  let { session, isPractice = false, isEncouraging = false }: Props = $props()

  /** The others are only counted, to keep the way to the buttons short. */
  const SHOWN = 3

  let showsAll = $state<boolean>(false)

  const { reviewed, forgotten } = $derived(summarize(session))
  const phrases = $derived(
    new Map(
      session.done.map(({ step: { item } }) => [
        item.flashcard.id,
        item.flashcard.phrase,
      ]),
    ),
  )
  const highlights = $derived(isEncouraging ? findHighlights(session) : null)
</script>

<div class="animate-rise-in grid w-full max-w-sm gap-4">
  <h1 class="text-center text-xl">
    {count(reviewed, 'word')}
    {isPractice ? 'practiced' : 'reviewed'}
  </h1>
  {#if highlights?.moved.length}
    {const { moved } = $derived(highlights)}
    <ul
      class="flex flex-wrap justify-center gap-2"
      aria-label="Known better now"
    >
      {#each moved.slice(0, SHOWN) as { id, charText, skill, level } (id)}
        <li class="min-w-0">
          <WordPopup
            phrase={phrases.get(id)!}
            enableAddToLibrary={false}
            class="flex min-h-11 max-w-full items-center gap-2 rounded-full bg-surface-500/10 px-3 py-1 transition-colors active:bg-surface-500/30"
          >
            <span
              class={[
                'animate-pop-in size-2 shrink-0 rounded-full',
                LEVEL_COLORS[level],
              ]}
            ></span>
            <span class="min-w-0 truncate">
              <span lang="zh">{charText}</span>{skill ? `: ${skill}` : ''}
              <span class="text-sm opacity-70">
                is now {LEVEL_NAMES[level]}
              </span>
            </span>
          </WordPopup>
        </li>
      {/each}
      {#if moved.length > SHOWN}
        <li class="px-1 py-1 text-sm opacity-70">
          and {moved.length - SHOWN} more moved up
        </li>
      {/if}
    </ul>
  {/if}
  {#if highlights?.note}
    <p class="text-center text-sm">{highlights.note}</p>
  {/if}
  {#if forgotten.length > 0}
    <div class="grid gap-2">
      <p class="text-sm opacity-70">Forgotten: {forgotten.length}</p>
      <ul class="divide-y divide-surface-500/20 rounded-lg bg-surface-500/10">
        {#each showsAll ? forgotten : forgotten.slice(0, SHOWN) as { id, phrase } (id)}
          <li>
            <WordPopup
              {phrase}
              enableAddToLibrary={false}
              class="flex w-full px-3 py-1.5 transition-colors active:bg-surface-500/20"
            >
              <WordLines word={withExplanation(withCorrection(phrase))} />
            </WordPopup>
          </li>
        {/each}
      </ul>
      {#if forgotten.length > SHOWN && !showsAll}
        <button
          type="button"
          class="h-11 text-sm text-primary-400"
          onclick={() => (showsAll = true)}
        >
          Show all {forgotten.length}
        </button>
      {/if}
    </div>
  {:else if reviewed > 0}
    <p class="text-center text-sm opacity-70">You remembered all of them.</p>
  {/if}
</div>
