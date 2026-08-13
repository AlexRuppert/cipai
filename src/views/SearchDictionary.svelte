<script lang="ts">
  import PhraseCard from '@/components/PhraseCard.svelte'
  import Spinner from '@/components/Spinner.svelte'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { PhrasesGetResult } from '@/server/api/dictionary/phrases/phrases.schema'
  import {
    search,
    SearchModeArray,
    type SearchMode,
  } from '@/views/searchDictionary'
  import { BookSearch, Bot, Search } from '@lucide/svelte'
  import { SegmentedControl } from '@skeletonlabs/skeleton-svelte'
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

    searchResults = await search(searchQuery, searchMode)
    isSearching = false
  }
  const throttledSearch = throttle(
    { interval: 300, trailing: true },
    performSearch,
  )

  let searchResults = $state<PhrasesGetResult[]>([])
  let searchQuery = $state<string>('')

  function handleSearchSelection({ charText }: { charText: string }) {
    searchQuery = charText
  }

  let searchMode = $state<SearchMode>(SearchModeArray[0])
  let isSearching = $state<boolean>(false)
  function clearSearchResults() {
    searchResults = []
  }
  $effect(() => {})
  //searchQuery = '没'
  //performSearch()
  const commonPropsWordsPhrases = {
    copyMenuOptions: [
      {
        value: 'search-hanzi',
        label: 'Search Hanzi',
      },
    ],
    onCopyMenuSelect: ({
      value,
      charText,
    }: {
      value: string
      charText: string
    }) => {
      if (value === 'search-hanzi') {
        handleSearchSelection({ charText })
      }
    },
  }
</script>

<div
  class={[
    'card preset-filled-surface-50-950 rounded-lg overflow-hidden',
    className,
  ]}
  {...rest}
>
  <div class={['flex place-items-center gap-2 p-2 flex-col sm:flex-row']}>
    <div class="flex justify-center">
      <SegmentedControl
        defaultValue={SearchModeArray[0]}
        onValueChange={({ value }) =>
          (searchMode = value as unknown as SearchMode)}
      >
        <SegmentedControl.Control class="p-1">
          <SegmentedControl.Indicator />
          <SegmentedControl.Item
            value={SearchModeArray[0]}
            title="Dictionary"
            aria-label="Dictionary"
          >
            <SegmentedControl.ItemText>
              <BookSearch class="size-4" />
            </SegmentedControl.ItemText>
            <SegmentedControl.ItemHiddenInput />
          </SegmentedControl.Item>
          <SegmentedControl.Item
            value={SearchModeArray[1]}
            title="AI"
            aria-label="AI"
          >
            <SegmentedControl.ItemText>
              <Bot class="size-4" />
            </SegmentedControl.ItemText>
            <SegmentedControl.ItemHiddenInput />
          </SegmentedControl.Item>
        </SegmentedControl.Control>
      </SegmentedControl>
    </div>
    <div class="flex gap-2 justify-center w-full">
      <div
        class={[
          'p-0.5 w-full max-w-md',
          searchMode === 'ai' &&
            'max-w-md bg-linear-120  from-violet-600 via-violet-600 to-pink-500 rounded-full',
        ]}
      >
        <input
          class={['input ring-1', searchMode === 'ai' && 'ring-transparent ']}
          type="search"
          placeholder={`Search ${searchMode === 'dict' ? 'dictionary' : 'AI'}...`}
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
      <div class="card preset-tonal rounded-lg overflow-hidden">
        <PhraseCard
          phrase={result as PhrasesGetResult}
          {...commonPropsWordsPhrases}
        />
      </div>
    {/each}
    <!-- Display search results here -->
  </div>
</div>
