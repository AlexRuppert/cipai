<script lang="ts">
  import LoadingBar from '@/components/LoadingBar.svelte'
  import Notice from '@/components/Notice.svelte'
  import PhraseCard from '@/components/PhraseCard.svelte'
  import SearchInput from '@/components/SearchInput.svelte'
  import SearchModeSwitch from '@/components/SearchModeSwitch.svelte'
  import Suggestions from '@/components/Suggestions.svelte'
  import { toaster } from '@/components/Toaster.svelte'

  import { decodeQueryParams, pushWithQueryParams } from '@/lib/query-params'
  import { isText, mayBeText } from '@/lib/reader/reading'
  import { createLatest, createRouteQuery } from '@/lib/search/search-state'
  import { createTypedSearch } from '@/lib/search/typed-search'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
  import { llmApiKey } from '@/stores/app'
  import { openText } from '@/stores/reader'
  import { recentSearches, rememberSearch } from '@/stores/recent-searches'
  import {
    search,
    SearchModeArray,
    type SearchMode,
  } from '@/views/searchDictionary'

  import SvelteVirtualList from '@humanspeak/svelte-virtual-list'

  import { BookOpenText, BookSearch, Bot, History } from '@lucide/svelte'
  import { untrack } from 'svelte'
  import { push, router } from 'svelte-spa-router'
  import { SvelteSet } from 'svelte/reactivity'

  interface Props extends CustomElement {}
  let { class: className, ...rest }: Props = $props()

  const latestSearch = createLatest()
  const routeQuery = createRouteQuery()

  let searchResults = $state.raw<PhraseDto.Output.Get[]>([])
  let searchQuery = $state<string>('')
  let searchMode = $state<SearchMode>(SearchModeArray[0])
  let isSearching = $state<boolean>(false)
  /** The query that found nothing, or empty. */
  let fruitlessQuery = $state<string>('')
  /** The query of the last search that was started, and of the one whose results are shown. */
  let startedQuery = ''
  let shownQuery = ''
  /** After an error only the search button tries again, not each typed letter. */
  let hasFailed = $state<boolean>(false)
  const needsKey = $derived(searchMode === 'ai' && !llmApiKey.value)
  const typedSearch = createTypedSearch((query) => {
    if (searchMode === 'dict' && !hasFailed) performSearch(query, true)
  })
  /** Entries added since the search; its results do not know about them. */
  const addedKeys = new SvelteSet<string>()

  /** While typing, the results before stay until the new ones are there. */
  async function performSearch(input: string, isTyping = false) {
    typedSearch.cancel()
    const query = input.trim()
    if (isTyping && query === startedQuery) return
    const isCurrent = latestSearch.start()
    startedQuery = query
    hasFailed = false
    if (!isTyping) clearResults()
    isSearching = !!query
    routeQuery.record(query)
    pushWithQueryParams('/search', { q: query }, isTyping)
    if (!query) return

    try {
      const results = await search(query, searchMode)
      if (!isCurrent()) return
      clearResults()
      if (!results) {
        startedQuery = ''
        hasFailed = true
        return
      }
      searchResults = results
      shownQuery = query
      if (!results.length) fruitlessQuery = query
      else if (!isTyping) rememberSearch(query)
    } catch (error) {
      if (!isCurrent()) return
      clearResults()
      startedQuery = ''
      hasFailed = true
      if (needsKey) return // the screen says so
      toaster.error({
        title: 'Search failed',
        description: error instanceof Error ? error.message : 'Unknown error',
      })
    } finally {
      if (isCurrent()) isSearching = false
    }
  }

  function clearResults() {
    searchResults = []
    shownQuery = ''
    fruitlessQuery = ''
    addedKeys.clear()
  }

  /** A word that was only passed while typing another one is not worth remembering. */
  function finishTyping() {
    if (searchResults.length > 0 && searchQuery.trim() === shownQuery) {
      rememberSearch(shownQuery)
    }
  }

  /** The results of the same text may already be there from typing. */
  function submit(query: string) {
    const isShown = searchResults.length > 0 && query.trim() === shownQuery
    if (searchMode === 'dict' && isShown) finishTyping()
    else performSearch(query)
  }

  function searchFor(query: string) {
    searchQuery = query
    performSearch(query)
  }

  function changeMode(mode: SearchMode) {
    if (mode === searchMode) return
    searchMode = mode
    if (searchQuery.trim()) performSearch(searchQuery)
  }

  /** A search field drops the line breaks of what is pasted; the reader keeps them. */
  let pastedText = ''

  function readText() {
    const withoutBreaks = (text: string) => text.replaceAll(/\s/g, '')
    const isPasted = withoutBreaks(pastedText) === withoutBreaks(searchQuery)
    openText(isPasted ? pastedText : searchQuery)
    push('/reader')
  }

  let routeParameters = $derived.by(() => {
    return decodeQueryParams(router.querystring)
  })

  function followRoute({ mode, q }: typeof routeParameters) {
    if (SearchModeArray.includes(mode as SearchMode)) {
      searchMode = mode as SearchMode
    }
    if (routeQuery.isNew(q)) searchFor(q)
  }

  $effect(() => {
    const parameters = routeParameters
    untrack(() => followRoute(parameters))
  })
  // a search that starts after leaving would come back to this screen
  $effect(() => typedSearch.cancel)
</script>

{#snippet modeSwitch()}
  <SearchModeSwitch
    value={searchMode}
    options={[
      { value: 'dict', label: 'Dictionary', icon: BookSearch },
      { value: 'ai', label: 'AI', icon: Bot },
    ]}
    onChange={changeMode}
  />
{/snippet}

{#snippet readButton()}
  <button
    type="button"
    class="btn preset-tonal h-11 self-center rounded-full px-6"
    onclick={readText}
  >
    <BookOpenText class="size-4" />
    Read this text
  </button>
{/snippet}

<div
  class={[
    'card preset-filled-surface-50-950 rounded-lg h-full overflow-hidden flex flex-col',
    className,
  ]}
  {...rest}
>
  <h1 class="sr-only">Search</h1>
  <div
    class="p-2"
    onpaste={(event) =>
      (pastedText = event.clipboardData?.getData('text/plain') ?? '')}
  >
    <SearchInput
      placeholder={searchMode === 'dict' ? 'Search dictionary' : 'Ask AI'}
      bind:searchQuery
      coloredBorder={searchMode === 'ai'}
      onSubmit={submit}
      onType={typedSearch.type}
      onLeave={finishTyping}
      leading={modeSwitch}
    />
  </div>

  <div
    class="flex flex-col gap-2 px-2 relative flex-1 min-h-0 w-full max-w-5xl mx-auto"
  >
    {#if isSearching}
      <LoadingBar />
    {/if}
    {#if isText(searchQuery)}
      {@render readButton()}
    {/if}
    {#if searchResults.length > 0}
      <p class="text-center text-sm opacity-60" role="status">
        {searchResults.length} result{searchResults.length > 1 ? 's' : ''} found
      </p>
      <div class="flex-1 min-h-0">
        <!-- new results start at the top -->
        {#key searchResults}
          <SvelteVirtualList
            items={searchResults}
            defaultEstimatedItemHeight={380}
            bufferSize={3}
          >
            {#snippet renderItem(result)}
              <div class="card preset-tonal rounded-lg overflow-hidden mb-2">
                <PhraseCard
                  phrase={result}
                  canCompare
                  {addedKeys}
                  onAdded={(key) => addedKeys.add(key)}
                />
              </div>
            {/snippet}
          </SvelteVirtualList>
        {/key}
      </div>
    {:else if fruitlessQuery}
      <div class="animate-rise-in flex flex-col items-center gap-4 pt-8">
        <p role="status" class="text-center opacity-70 wrap-anywhere">
          Nothing found for “{fruitlessQuery}”.
        </p>
        {#if searchMode === 'dict'}
          <button
            type="button"
            class="btn preset-tonal h-11 rounded-full px-6"
            onclick={() => {
              searchQuery = fruitlessQuery
              changeMode('ai')
            }}
          >
            <Bot class="size-4" />
            Ask AI
          </button>
        {/if}
        {#if mayBeText(fruitlessQuery) && !isText(searchQuery)}
          {@render readButton()}
        {/if}
      </div>
    {:else if hasFailed && needsKey}
      <Notice
        text="Asking AI needs a key from you."
        action="Open settings"
        onAction={() => push('/settings')}
      />
    {:else if hasFailed && searchQuery}
      <Notice
        text="The search did not work."
        action="Try again"
        onAction={() => performSearch(searchQuery)}
      />
    {:else if !searchQuery}
      <div
        class="animate-rise-in w-full max-w-2xl mx-auto min-h-0 overflow-y-auto"
      >
        {#if recentSearches.value.length > 0}
          <h2 class="px-3 py-1 text-sm opacity-60">Recent searches</h2>
        {/if}
        {#each recentSearches.value as query (query)}
          <button
            type="button"
            class="flex h-11 w-full items-center gap-3 rounded-lg px-3 text-left hover:preset-tonal active:preset-tonal"
            onclick={() => searchFor(query)}
          >
            <History class="size-4 shrink-0 opacity-50" />
            <span class="truncate">{query}</span>
          </button>
        {/each}
        <Suggestions />
      </div>
    {/if}
  </div>
</div>
