<!-- New words, to add several to the library at once, also as known. -->
<script lang="ts" generics="T extends PhraseDto.Output.Get">
  import { count } from '@/lib/count'
  import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import { withCorrection } from '@/stores/corrections'
  import { withExplanation } from '@/stores/explanations'
  import Bot from '@lucide/svelte/icons/bot'
  import Check from '@lucide/svelte/icons/check'
  import Plus from '@lucide/svelte/icons/plus'
  import TagIcon from '@lucide/svelte/icons/tag'
  import type { Snippet } from 'svelte'
  import { SvelteSet } from 'svelte/reactivity'
  import ActionButton from './ActionButton.svelte'
  import LazyPopup from './LazyPopup.svelte'
  import PopoverCard from './PopoverCard.svelte'
  import NewWordTags from './NewWordTags.svelte'
  import WordLines from './WordLines.svelte'

  type Tag = Pick<TagDto.Output.Get, 'id' | 'name' | 'color' | 'emoji'>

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

  /** From here on it is worth saying that learning them takes a while. */
  const MANY = 10

  let tags = $state.raw<Tag[]>([])
  let isSaving = $state<boolean>(false)
  /** What was just done; a toast would cover the buttons. */
  let message = $state<string>('')

  const chosen = $derived(
    newWords.map(({ word }) => word).filter(({ id }) => chosenIds.has(id)),
  )
  const isAllChosen = $derived(chosen.length === newWords.length)

  function toggle(id: number) {
    message = ''
    if (!chosenIds.delete(id)) chosenIds.add(id)
  }

  function toggleAll() {
    if (isAllChosen) chosenIds.clear()
    else for (const { word } of newWords) chosenIds.add(word.id)
  }

  function chooseNext(amount: number) {
    message = ''
    chosenIds.clear()
    for (const { word } of newWords.slice(0, amount)) chosenIds.add(word.id)
  }

  async function save(send: () => Promise<boolean>, done: string) {
    if (isSaving) return
    isSaving = true
    const words = count(chosen.length, 'word')
    const succeeded = await send()
    isSaving = false
    if (!succeeded) return
    chosenIds.clear()
    message = `${words} ${done}`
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

  <div
    class="sticky bottom-0 flex flex-col gap-2 border-t border-surface-300-700 bg-surface-50-950 p-2 pt-2 text-sm"
  >
    <p class="px-1 opacity-70 empty:hidden" role="status">
      {#if chosen.length > MANY}
        New words come a few at a time, after the words that are due.
      {:else}{message}{/if}
    </p>
    <div class="flex gap-2">
      <LazyPopup
        kind="popover"
        class={[
          'btn h-11 max-w-28 px-3',
          tags.length ? 'preset-tonal-primary' : 'preset-tonal',
        ]}
        aria-label="Tags for these words"
        title="Tags for these words"
      >
        {#snippet trigger()}
          <TagIcon class="size-4 shrink-0" />
          {#if tags.length}
            <span class="truncate">
              {tags.map(({ name }) => name).join(', ')}
            </span>
          {/if}
        {/snippet}
        <PopoverCard>
          <NewWordTags {tags} onChange={(next) => (tags = next)} />
        </PopoverCard>
      </LazyPopup>
      <button
        type="button"
        class="btn preset-tonal h-11 px-3"
        disabled={!chosen.length || isSaving}
        onclick={() => save(() => onKnown(chosen), 'added as known')}
      >
        <Check class="size-4" />
        I know {chosen.length === 1 ? 'it' : 'them'}
      </button>
      <button
        type="button"
        class="btn preset-filled-primary-500 h-11 min-w-0 flex-1 px-3"
        disabled={!chosen.length || isSaving}
        onclick={() =>
          save(
            () =>
              onAdd(
                chosen,
                tags.map(({ name }) => name),
              ),
            'added to your library',
          )}
      >
        <Plus class="size-4 shrink-0" />
        Add {chosen.length || ''}
      </button>
    </div>
  </div>
{/if}
