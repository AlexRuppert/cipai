<!-- New words, to add several to the library at once, also as known. -->
<script lang="ts" generics="T extends PhraseDto.Output.Get">
  import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
  import { withCorrection } from '@/stores/corrections'
  import { withExplanation } from '@/stores/explanations'
  import Bot from '@lucide/svelte/icons/bot'
  import type { Snippet } from 'svelte'
  import { SvelteSet } from 'svelte/reactivity'
  import ActionButton from './ActionButton.svelte'
  import NewWordActions from './NewWordActions.svelte'
  import WordLines from './WordLines.svelte'

  interface Props {
    /** With the number of times each is in the text. */
    newWords: { word: T; count: number }[]
    order?: string
    emptyText?: string
    /** Give a set to choose words in advance, or to keep the choice. */
    chosenIds?: SvelteSet<number>
    /** Offers to choose this many with one tap, for long lists. */
    nextWords?: number
    /** After the last word, or instead of all. */
    after?: Snippet
    // Each says whether that worked.
    onAdd: (words: T[], tagNames: string[]) => Promise<boolean>
    onKnown: (words: T[]) => Promise<boolean>
  }
  let {
    newWords,
    order = 'Most useful first',
    emptyText = 'No new words. Every word here is in your library or known to you.',
    chosenIds = new SvelteSet<number>(),
    nextWords,
    after,
    onAdd,
    onKnown,
  }: Props = $props()

  const chosen = $derived(
    newWords.map(({ word }) => word).filter(({ id }) => chosenIds.has(id)),
  )
  const isAllChosen = $derived(chosen.length === newWords.length)

  function toggle(id: number) {
    if (!chosenIds.delete(id)) chosenIds.add(id)
  }

  function toggleAll() {
    if (isAllChosen) chosenIds.clear()
    else for (const { word } of newWords) chosenIds.add(word.id)
  }

  function chooseNext(amount: number) {
    chosenIds.clear()
    for (const { word } of newWords.slice(0, amount)) chosenIds.add(word.id)
  }
</script>

{#if newWords.length === 0}
  <p class="animate-rise-in p-8 text-center opacity-70">
    {emptyText}
  </p>
  {@render after?.()}
{:else}
  <div class="flex items-center justify-between gap-2 px-3 pb-1.5 text-sm">
    <p class="opacity-60">{order}</p>
    <div class="flex gap-1.5">
      {#if nextWords && newWords.length > nextWords}
        <ActionButton
          label={`Choose the next ${nextWords}`}
          onclick={() => chooseNext(nextWords)}
        >
          Next {nextWords}
        </ActionButton>
      {/if}
      <ActionButton onclick={toggleAll}>
        {isAllChosen ? 'Choose none' : 'Choose all'}
      </ActionButton>
    </div>
  </div>
  <ul class="min-h-0 flex-1 overflow-y-auto">
    {#each newWords as { word, count } (word.id)}
      <li class="[contain-intrinsic-height:3.5rem] [content-visibility:auto]">
        <label
          class="flex min-h-14 cursor-pointer items-center gap-3 px-3 py-1 has-checked:bg-primary-500/15"
        >
          <input
            type="checkbox"
            class="checkbox size-5 shrink-0"
            checked={chosenIds.has(word.id)}
            onchange={() => toggle(word.id)}
          />
          <WordLines word={withExplanation(withCorrection(word))} />
          {#if word.source === 'LLM'}
            <Bot
              class="size-4 shrink-0 text-violet-300"
              role="img"
              aria-label="Written by AI"
              aria-hidden="false"
            />
          {/if}
          {#if count > 1}
            <span
              class="text-sm opacity-60"
              title={`${count} times in this text`}
            >
              {count}×
            </span>
          {/if}
        </label>
      </li>
    {/each}
    {#if after}<li>{@render after()}</li>{/if}
  </ul>

  <NewWordActions {chosen} {onAdd} {onKnown} onDone={() => chosenIds.clear()} />
{/if}
