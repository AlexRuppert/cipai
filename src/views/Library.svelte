<script lang="ts">
  import PhraseCard from '@/components/PhraseCard.svelte'
  import Spinner from '@/components/Spinner.svelte'
  import type { TagCreateInput } from '@/components/TagsPicker.svelte'
  import TagsPicker from '@/components/TagsPicker.svelte'
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { TagsApi } from '@/lib/api/tags'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { FlashcardGetResult } from '@/server/api/flashcards/flashcards.schema'
  import type { TagGetResult } from '@/server/api/tags/tags.schema'
  import { Search } from '@lucide/svelte'
  import { isEmpty, throttle } from 'radashi'
  interface Props extends CustomElement {}
  let { class: className, ...rest }: Props = $props()

  async function performSearch() {
    if (isEmpty(searchQuery)) {
      searchResults = []
      return
    }
    isSearching = true
    clearSearchResults()

    searchResults = (await FlashcardsApi.getFlashcards(searchQuery)) ?? []

    isSearching = false
  }

  async function handleAssignTags(assignedTags: TagGetResult[]) {
    tags = [
      ...tags,
      ...assignedTags.filter(
        (assignedTag) => !tags.some((tag) => tag.id === assignedTag.id),
      ),
    ]
  }

  async function handleRemoveTags(removedTags: TagGetResult[]) {
    const removedTagIds = new Set(removedTags.map((tag) => tag.id))
    tags = tags.filter((tag) => !removedTagIds.has(tag.id))
  }

  async function handleCreateTags(tagInputs: TagCreateInput[]) {
    const createdTags = await Promise.all(
      tagInputs.map((tagInput) => TagsApi.create(tagInput)),
    )
    return createdTags.filter((tag): tag is TagGetResult => tag !== null)
  }
  const throttledSearch = throttle(
    { interval: 300, trailing: true },
    performSearch,
  )

  let searchResults = $state<FlashcardGetResult[]>([])
  let searchQuery = $state<string>('')

  let isSearching = $state<boolean>(false)
  function clearSearchResults() {
    searchResults = []
  }
  let tags = $state<TagGetResult[]>([])

  async function loadTags(name?: string) {
    tags = (await TagsApi.list(name)).slice(0, 3)
  }
  $effect(() => {
    loadTags()
  })
</script>

<div
  class={[
    'card preset-filled-surface-50-950 rounded-lg overflow-hidden',
    className,
  ]}
  {...rest}
>
  <div class={['flex place-items-center gap-2 p-2 flex-col sm:flex-row']}>
    <div class="flex gap-2 justify-center w-full">
      <div class={['relative p-0.5 w-full max-w-md']}>
        <Search
          class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 opacity-60"
        />
        <input
          class={['pl-9 input ring-1']}
          type="search"
          placeholder={`Search library...`}
          bind:value={searchQuery}
          onkeypress={(e) => {
            if (e.key === 'Enter') {
              throttledSearch()
            }
          }}
        />
      </div>
      <button
        class="btn preset-tonal"
        onclick={() => {
          throttledSearch()
        }}><Search></Search></button
      >
    </div>
  </div>
  <div class="flex flex-col gap-2 p-2 relative min-h-20">
    {#if isSearching}
      <Spinner class="place-self-center absolute" sizeClass="size-24"></Spinner>
    {/if}
    {#if searchResults.length > 0 && !isSearching}
      <p class="text-center text-sm opacity-50">
        {searchResults.length} result{searchResults.length > 1 ? 's' : ''} found
      </p>
    {/if}
    {#each searchResults as result, index}
      <div
        class="card preset-tonal rounded-lg overflow-hidden flex flex-col gap-2"
      >
        <PhraseCard
          phrase={result.phrase}
          class="p-2"
          on:click={() => {
            console.log('Clicked phrase:', result.phrase)
          }}
        ></PhraseCard>
        <div class="flex p-1">
          <TagsPicker
            {tags}
            editable
            onAssignTags={handleAssignTags}
            onRemoveTags={handleRemoveTags}
            onCreateTags={handleCreateTags}
          />
        </div>
      </div>
    {/each}
    <!-- Display search results here -->
  </div>
</div>
