<script lang="ts">
  import Spinner from '@/components/Spinner.svelte'
  import { toaster } from '@/components/Toaster.svelte'

  import { decodeQueryParams, pushWithQueryParams } from '@/lib/query-params'
  import { createLatest, createRouteQuery } from '@/lib/search/search-state'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
  import {
    search,
    SearchModeArray,
    type SearchMode,
  } from '@/views/searchDictionary'
  import SvelteVirtualList from '@humanspeak/svelte-virtual-list'

  import PhraseCard from '@/components/PhraseCard.svelte'
  import SearchInput from '@/components/SearchInput.svelte'
  import { BookSearch, Bot } from '@lucide/svelte'
  import { SegmentedControl } from '@skeletonlabs/skeleton-svelte'
  import { isEmpty } from 'radashi'
  import { router } from 'svelte-spa-router'

  interface Props extends CustomElement {}
  let { class: className, ...rest }: Props = $props()

  const latestSearch = createLatest()
  const routeQuery = createRouteQuery()

  async function performSearch(query: string) {
    query = query.trim()
    const isCurrent = latestSearch.start()
    if (isEmpty(query)) {
      searchResults = []
      isSearching = false
      return
    }
    isSearching = true
    clearSearchResults()
    routeQuery.record(query)
    pushWithQueryParams('/search', { q: query })
    try {
      const results = await search(query, searchMode)
      if (isCurrent()) searchResults = results
    } catch (error) {
      if (!isCurrent()) return
      toaster.error({
        title: 'Search failed',
        description: error instanceof Error ? error.message : 'Unknown error',
      })
    } finally {
      if (isCurrent()) isSearching = false
    }
  }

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

  $effect(() => {
    const mode = routeParameters.mode
    const query = routeParameters.q

    if (mode && mode !== searchMode) {
      searchMode = mode as SearchMode
    }

    if (routeQuery.isNew(query)) {
      searchQuery = query
      performSearch(searchQuery)
    }
  })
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
    <div
      class="flex flex-col sm:flex-row gap-2 w-full sm:max-w-lg md:max-w-2xl"
    >
      <SegmentedControl
        defaultValue={SearchModeArray[0]}
        onValueChange={({ value }) => (searchMode = value as SearchMode)}
        class={['w-50 place-self-center sm:w-auto']}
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

      <SearchInput
        placeholder={`Search ${searchMode === 'dict' ? 'dictionary' : 'AI'}...`}
        bind:searchQuery
        coloredBorder={searchMode === 'ai'}
        onSubmit={performSearch}
      />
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
          <PhraseCard phrase={result} />
        </div>
      {/snippet}
    </SvelteVirtualList>
  </div>
</div>
