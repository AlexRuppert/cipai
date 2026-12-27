<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import { toaster } from '@/components/Toaster.svelte'
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { WordListsApi } from '@/lib/api/word-lists'
  import Check from '@lucide/svelte/icons/check'
  import Plus from '@lucide/svelte/icons/plus'
  import { Popover } from '@skeletonlabs/skeleton-svelte'
  import LazyPopup from './LazyPopup.svelte'
  import ListPicker from './ListPicker.svelte'
  import NewWordTags from './NewWordTags.svelte'
  import SearchModeSwitch from './SearchModeSwitch.svelte'

  type Tag = Pick<TagDto.Output.Get, 'id' | 'name' | 'color' | 'emoji'>

  interface Props extends CustomElement {
    phrase: PhraseDto.Output.Get
    isInLibrary?: boolean
    /** Whether the check mark should draw attention, because it is new. */
    isJustAdded?: boolean
    onAdded?: () => void
  }

  let {
    phrase,
    isInLibrary = false,
    isJustAdded = false,
    onAdded,
    class: className,
    ...rest
  }: Props = $props()

  let addButton = $state<HTMLButtonElement>()

  let isOpen = $state(false)
  let stagedTags = $state<Tag[]>([])
  let stagedLists = $state.raw<number[]>([])
  let groups = $state<'tags' | 'lists'>('tags')
  let isAdding = $state(false)

  function resetStaged() {
    stagedTags = []
    stagedLists = []
    groups = 'tags'
  }

  function toggleList(id: number) {
    stagedLists = stagedLists.includes(id)
      ? stagedLists.filter((other) => other !== id)
      : [...stagedLists, id]
  }

  const withCount = (label: string, count: number) =>
    count ? `${label} (${count})` : label

  /** `isOnlySaved`: kept in the library, but never asked. */
  async function handleAdd(isOnlySaved = false) {
    if (isAdding) return

    isAdding = true
    try {
      const result = await FlashcardsApi.createFlashcard(
        phrase,
        stagedTags.map((tag) => tag.name),
        isOnlySaved ? [] : undefined,
      )
      if (result) {
        const { charText, pinyinText } = phrase
        await Promise.all(
          stagedLists.map((id) =>
            WordListsApi.addWords(id, [{ charText, pinyinText }]),
          ),
        )
        toaster.success({
          title: isOnlySaved ? 'Saved without review' : 'Added to library',
          description: `“${phrase.charText}” is in your library now.`,
        })
        isOpen = false
        resetStaged()
        onAdded?.()
      }
    } finally {
      isAdding = false
    }
  }
</script>

{#if isInLibrary}
  <span
    class={[
      'inline-flex items-center justify-center text-success-500',
      className,
    ]}
    role="img"
    aria-label="In your library"
    title="In your library"
  >
    <Check class={['size-[1em]', isJustAdded && 'animate-pop-in']} />
  </span>
{:else}
  <LazyPopup
    kind="popover"
    bind:open={isOpen}
    initialFocusEl={() => addButton ?? null}
    onOpenChange={(open) => {
      if (!open) resetStaged()
    }}
    class={[
      'btn-icon-xl inline-flex min-h-11 min-w-11 items-center justify-center',
      className,
    ]}
    aria-label="Add to library"
    title="Add to library"
    {...rest}
  >
    {#snippet trigger()}
      <Plus class="size-[1em]" />
    {/snippet}

    <Popover.Content
      class="w-[min(20rem,calc(100vw-2rem))] rounded-md border border-surface-300-700 bg-surface-50-950 p-3 shadow-lg grid gap-3"
    >
      <SearchModeSwitch
        value={groups}
        options={[
          { value: 'tags', label: withCount('Tags', stagedTags.length) },
          { value: 'lists', label: withCount('Lists', stagedLists.length) },
        ]}
        onChange={(next) => (groups = next)}
      />
      {#if groups === 'tags'}
        <NewWordTags
          tags={stagedTags}
          suggestFor={phrase}
          onChange={(tags) => (stagedTags = tags)}
        />
      {:else}
        <ListPicker chosenIds={stagedLists} onToggle={toggleList} />
      {/if}
      <button
        bind:this={addButton}
        type="button"
        class="btn preset-filled-primary h-11"
        disabled={isAdding}
        onclick={() => void handleAdd()}
      >
        Add to library
      </button>
      <button
        type="button"
        class="btn preset-tonal h-11"
        disabled={isAdding}
        onclick={() => void handleAdd(true)}
      >
        Only save, no review
      </button>
    </Popover.Content>
  </LazyPopup>
{/if}
