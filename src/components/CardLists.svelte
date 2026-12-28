<!-- The word lists of a card, on one button that also changes them. -->
<script lang="ts">
  import { WordListsApi } from '@/lib/api/word-lists'
  import { fullName } from '@/lib/word-lists/word-lists'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import type { WordListDto } from '@/server/api/word-lists/word-lists.schema'
  import { wordLists } from '@/stores/word-lists'
  import { Popover } from '@skeletonlabs/skeleton-svelte'
  import CardIcon from './CardIcon.svelte'
  import LazyPopup from './LazyPopup.svelte'
  import ListPicker from './ListPicker.svelte'

  interface Props {
    flashcard: FlashcardDto.Output.Get
    onChanged?: (flashcard: FlashcardDto.Output.Get) => void
    class?: string
  }
  let { flashcard, onChanged, class: className }: Props = $props()

  /** Null while it is not known which word of a list to remove. */
  let memberships = $state.raw<WordListDto.Output.Membership[] | null>(null)
  let isSaving = $state<boolean>(false)

  const names = $derived(
    flashcard.lists.map(({ name, parentName }) => fullName(name, parentName)),
  )

  async function load() {
    const loaded = await WordListsApi.getMemberships(flashcard.phrase)
    memberships = loaded
    return loaded
  }

  async function toggle(id: number) {
    if (isSaving || !memberships) return
    isSaving = true
    const present = memberships.filter(({ listId }) => listId === id)
    const { charText, pinyinText } = flashcard.phrase
    const isSaved = present.length
      ? await WordListsApi.removeWords(
          id,
          present.map(({ wordId }) => wordId),
        )
      : await WordListsApi.addWords(id, [{ charText, pinyinText }])
    const now = isSaved ? await load() : null
    if (now) {
      const all = wordLists.value ?? []
      const lists = all
        .filter((list) => now.some(({ listId }) => listId === list.id))
        .map(({ id, name, parentId }) => ({
          id,
          name,
          parentId,
          parentName: all.find((other) => other.id === parentId)?.name ?? null,
        }))
      onChanged?.({ ...flashcard, lists })
    }
    isSaving = false
  }
</script>

<LazyPopup
  kind="popover"
  class={['flex h-11 min-w-11 items-center justify-center', className]}
  aria-label={names.length ? `Lists: ${names.join(', ')}` : 'Add to a list'}
  title="Lists"
  onOpenChange={(isOpen) => {
    if (isOpen) load()
  }}
>
  {#snippet trigger()}
    {#if names.length}
      <span class="chip preset-tonal min-w-0 max-w-full gap-1 p-1">
        <CardIcon name="list-tree" class="size-3.5 shrink-0 opacity-60" />
        <span class="truncate leading-5">{names[0]}</span>
        {#if names.length > 1}
          <span class="shrink-0 pr-1">+{names.length - 1}</span>
        {/if}
      </span>
    {:else}
      <CardIcon name="list-tree" class="size-4 opacity-60" />
    {/if}
  {/snippet}
  <Popover.Content
    class="w-[min(20rem,calc(100vw-2rem))] rounded-md border border-surface-300-700 bg-surface-50-950 p-3 shadow-lg"
  >
    <ListPicker
      chosenIds={memberships?.map(({ listId }) => listId) ?? []}
      isDisabled={isSaving || !memberships}
      onToggle={toggle}
    />
  </Popover.Content>
</LazyPopup>
