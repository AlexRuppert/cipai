<script lang="ts">
  import Spinner from '@/components/Spinner.svelte'

  import SvelteVirtualList from '@humanspeak/svelte-virtual-list'
  import { decodeQueryParams, pushWithQueryParams } from '@/lib/query-params'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
  import {
    search,
    SearchModeArray,
    type SearchMode,
  } from '@/views/searchDictionary'

  import { BookSearch, Bot, Search } from '@lucide/svelte'
  import { SegmentedControl } from '@skeletonlabs/skeleton-svelte'
  import { isEmpty, throttle } from 'radashi'
  import { router } from 'svelte-spa-router'
  import PhraseCard from '@/components/PhraseCard.svelte'

  interface Props extends CustomElement {}
  let { class: className, ...rest }: Props = $props()

  async function performSearch() {
    searchQuery = searchQuery.trim()
    if (isEmpty(searchQuery)) {
      searchResults = []
      return
    }
    isSearching = true
    clearSearchResults()
    pushWithQueryParams('/search', { q: searchQuery })
    searchResults = await search(searchQuery, searchMode)
    isSearching = false
  }
  const throttledSearch = throttle(
    { interval: 300, trailing: true },
    performSearch,
  )

  let searchResults = $state<PhraseDto.Output.Get[]>([])
  let searchQuery = $state<string>('')

  let searchMode = $state<SearchMode>(SearchModeArray[0])
  let isSearching = $state<boolean>(false)
  function clearSearchResults() {
    searchResults = []
  }

  let routeParameters = $derived.by(() => {
    return decodeQueryParams(router.querystring)
  })

  let lastSyncedRouteQuery = ''

  $effect(() => {
    const mode = routeParameters.mode
    const query = routeParameters.q

    if (mode && mode !== searchMode) {
      searchMode = mode as SearchMode
    }

    if (typeof query === 'string' && query !== lastSyncedRouteQuery) {
      lastSyncedRouteQuery = query
      searchQuery = query
      performSearch()
    }
  })
  //searchQuery = '没'
  //performSearch()
</script>

<div
  class={[
    'card preset-filled-surface-50-950 rounded-lg grow h-[calc(100%-1px)] overflow-hidden',
    className,
  ]}
  {...rest}
>
  <div
    class={['flex  p-2  w-full justify-center items-center', className]}
    {...rest}
  >
    <div class="flex flex-col sm:flex-row gap-2">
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

      <div class="flex gap-2 grow w-sm md:w-xl">
        <div
          class={[
            'p-0.5 w-full max-w-md justify-center grow',
            searchMode === 'ai' &&
              'max-w-md bg-linear-120  from-violet-600 via-violet-600 to-pink-500 rounded-full',
          ]}
        >
          <div class="relative w-full">
            <Search
              class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 opacity-60"
            />
            <input
              class={[
                'pl-9 input ring-1 w-full',
                searchMode === 'ai' && 'ring-transparent ',
              ]}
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
        </div>
        <button
          class="btn preset-tonal"
          onclick={() => {
            throttledSearch()
          }}><Search></Search></button
        >
      </div>
    </div>
  </div>
  <div
    class="flex flex-col gap-2 relative h-full lg:max-w-5xl lg:mx-auto overflow-hidden"
  >
    {#if isSearching}
      <Spinner class="place-self-center absolute" sizeClass="size-24"></Spinner>
    {/if}
    {#if searchResults.length > 0 && !isSearching}
      <p class="text-center text-sm opacity-50">
        {searchResults.length} result{searchResults.length > 1 ? 's' : ''} found
      </p>
    {/if}

    <SvelteVirtualList items={searchResults}>
      {#snippet renderItem(result)}
        <div class="card preset-tonal rounded-lg overflow-hidden mb-2 ml-2">
          <PhraseCard phrase={result as PhraseDto.Output.Get} />
        </div>
      {/snippet}
    </SvelteVirtualList>

    <!-- Display search results here -->
  </div>
</div>
