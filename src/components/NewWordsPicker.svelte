<!-- New words, to add several to the library at once or to mark them as known. -->
<script lang="ts" generics="T extends PhraseDto.Output.Get">
  import { TagsApi } from '@/lib/api/tags'
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import { withCorrection } from '@/stores/corrections'
  import { Check, Plus, Tag as TagIcon } from '@lucide/svelte'
  import { Popover } from '@skeletonlabs/skeleton-svelte'
  import { SvelteSet } from 'svelte/reactivity'
  import FilterChip from './FilterChip.svelte'
  import LazyPopup from './LazyPopup.svelte'
  import TagsPicker, { type TagCreateInput } from './TagsPicker.svelte'

  type Tag = Pick<TagDto.Output.Get, 'id' | 'name' | 'color' | 'emoji'>

  interface Props {
    /** With the number of times each is in the text. */
    newWords: { word: T; count: number }[]
    order?: string
    emptyText?: string
    /** Give a set to choose words in advance, or to keep the choice. */
    chosenIds?: SvelteSet<number>
    // Each says whether that worked.
    onAdd: (words: T[], tagNames: string[]) => Promise<boolean>
    onKnown: (words: T[]) => Promise<boolean>
  }
  let {
    newWords,
    order = 'Most useful first',
    emptyText = 'No new words. Every word here is in your library or known to you.',
    chosenIds = new SvelteSet<number>(),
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

  async function save(send: () => Promise<boolean>, done: string) {
    if (isSaving) return
    isSaving = true
    const words = `${chosen.length} ${chosen.length === 1 ? 'word' : 'words'}`
    const succeeded = await send()
    isSaving = false
    if (!succeeded) return
    chosenIds.clear()
    message = `${words} ${done}`
  }

  async function createTags(inputs: TagCreateInput[]) {
    const created = await Promise.all(inputs.map((i) => TagsApi.create(i)))
    const added = created.filter((tag): tag is TagDto.Output.Get => !!tag)
    tags = [...tags, ...added]
    return added.length > 0
  }
</script>

{#if newWords.length === 0}
  <p class="animate-rise-in p-8 text-center opacity-70">
    {emptyText}
  </p>
{:else}
  <div class="flex items-center justify-between gap-2 px-3 text-sm">
    <p class="opacity-60">{order}</p>
    <FilterChip onclick={toggleAll}>
      {isAllChosen ? 'Choose none' : 'Choose all'}
    </FilterChip>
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
          <span class="min-w-0 flex-1">
            <span class="flex items-baseline gap-2">
              <span class="text-xl" lang="zh">{word.charText}</span>
              <span class="truncate text-sm text-secondary-300">
                {convertPinyinToToneMarks(word.pinyinText)}
              </span>
            </span>
            <span class="block truncate text-sm opacity-70">
              {withCorrection(word).definitions?.join(' / ')}
            </span>
          </span>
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
        <Popover.Content
          class="z-50 w-[min(20rem,calc(100vw-2rem))] rounded-md border border-surface-300-700 bg-surface-50-950 p-3 shadow-lg"
        >
          <TagsPicker
            inline
            editable
            {tags}
            onAssignTags={(added) => {
              tags = [...tags, ...added]
              return true
            }}
            onRemoveTags={(removed) => {
              tags = tags.filter((tag) => !removed.some((r) => r.id === tag.id))
              return true
            }}
            onCreateTags={createTags}
          />
        </Popover.Content>
      </LazyPopup>
      <button
        type="button"
        class="btn preset-tonal h-11 px-3"
        disabled={!chosen.length || isSaving}
        onclick={() => save(() => onKnown(chosen), 'marked as known')}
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
