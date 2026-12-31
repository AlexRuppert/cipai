<script lang="ts">
  import LoadFailed from '@/components/LoadFailed.svelte'
  import LoadingBar from '@/components/LoadingBar.svelte'
  import Notice from '@/components/Notice.svelte'
  import PhraseCard from '@/components/PhraseCard.svelte'
  import SearchInput from '@/components/SearchInput.svelte'
  import SearchModeSwitch from '@/components/SearchModeSwitch.svelte'
  import Suggestions from '@/components/Suggestions.svelte'
  import { toaster } from '@/components/Toaster.svelte'
  import { LocalDictionaryApi } from '@/lib/api/dictionary'

  import { decodeQueryParams, pushWithQueryParams } from '@/lib/query-params'
  import { hasHanzi } from '@/lib/grammar/grammar'
  import { isText, mayBeText } from '@/lib/reader/reading'
  import { createTypedSearch } from '@/lib/search/typed-search'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import { llmApiKey } from '@/stores/app'
  import { openText } from '@/stores/reader'
  import { openAiKey } from '@/stores/links'
  import { errorText } from '@/lib/error-text'
  import { recentSearches, rememberSearch } from '@/stores/recent-searches'
  import { searchState } from '@/stores/search.svelte'
  import {
    search,
    searchAgain,
    SearchModeArray,
    type SearchMode,
  } from '@/views/searchDictionary'

  import SvelteVirtualList from '@humanspeak/svelte-virtual-list'

  import BookOpenText from '@lucide/svelte/icons/book-open-text'
  import BookSearch from '@lucide/svelte/icons/book-search'
  import Bot from '@lucide/svelte/icons/bot'
  import History from '@lucide/svelte/icons/history'
  import PencilLine from '@lucide/svelte/icons/pencil-line'
  import { untrack } from 'svelte'
  import { push, router } from 'svelte-spa-router'

  interface Props extends CustomElement {}
  let { class: className, ...rest }: Props = $props()

  const needsKey = $derived(searchState.mode === 'ai' && !llmApiKey.value)
  const typedSearch = createTypedSearch((query) => {
    if (searchState.mode === 'dict' && !searchState.hasFailed)
      performSearch(query, true)
  })
  let isArriving = true

  /** The words of a sentence follow the entries for all of it. */
  const shown = $derived([...searchState.results, ...searchState.words])
  const found = $derived.by(() => {
    const { length } = searchState.results
    return length ? `${length} result${length > 1 ? 's' : ''} found` : ''
  })
  const canRetry = $derived(searchState.hasFailed && shown.length > 0)
  /** Only what the results do not show themselves. */
  const status = $derived.by(() => {
    // after a failure, the buttons need the width
    if (searchState.searchedFor)
      return `Results for “${searchState.searchedFor}”:`
    if (searchState.results.length || !shown.length || canRetry) return ''
    return searchState.isSearching && searchState.mode === 'ai'
      ? 'Asking AI… Until then, its words:'
      : 'Words of the text:'
  })
  const canRead = $derived(isText(searchState.query))

  /** While typing, the results before stay until the new ones are there. */
  async function performSearch(input: string, isTyping = false) {
    typedSearch.cancel()
    const query = input.trim()
    if (isTyping && query === searchState.startedQuery) return
    const isCurrent = searchState.latest.start()
    searchState.startedQuery = query
    searchState.hasFailed = false
    if (!isTyping) searchState.clearResults()
    searchState.isSearching = !!query
    searchState.routeQuery.record(query)
    pushWithQueryParams('/search', { q: query }, isTyping)
    if (!query) return

    /** AI may fail or lack a key, but the words from the dictionary stay. */
    function showWords(words: typeof searchState.words) {
      if (!isCurrent() || !words.length) return
      searchState.words = words
      searchState.foundAt = LocalDictionaryApi.changes
      searchState.shownQuery = query
    }

    try {
      const found = await search(query, searchState.mode, showWords)
      if (!isCurrent()) return
      searchState.clearResults()
      if (!found) {
        searchState.startedQuery = ''
        searchState.hasFailed = true
        return
      }
      searchState.results = found.results
      searchState.words = found.words
      searchState.searchedFor = found.searchedFor ?? ''
      searchState.foundAt = LocalDictionaryApi.changes
      searchState.shownQuery = query
      if (!found.results.length && !found.words.length)
        searchState.fruitlessQuery = query
      else if (!isTyping) rememberSearch(query)
    } catch (error) {
      if (!isCurrent()) return
      if (searchState.mode === 'dict') searchState.clearResults()
      searchState.startedQuery = ''
      searchState.hasFailed = true
      if (needsKey) return // the screen says so
      toaster.error({
        title: 'Search failed',
        description: errorText(error),
      })
    } finally {
      if (isCurrent()) searchState.isSearching = false
    }
  }

  /** Words may have been added, removed or corrected on another screen. */
  async function refresh() {
    const { shownQuery, mode, results, words, isSearching, foundAt } =
      searchState
    if (isSearching || !shown.length) return
    if (foundAt === LocalDictionaryApi.changes) return
    const isCurrent = searchState.latest.start()
    const foundNow = LocalDictionaryApi.changes
    const next = await searchAgain(shownQuery, mode, { results, words })
    if (!isCurrent() || !next) return
    if (!next.results.length && !next.words.length) return
    searchState.addedKeys.clear()
    searchState.results = next.results
    searchState.words = next.words
    searchState.foundAt = foundNow
  }

  /** A word that was only passed while typing another one is not worth remembering. */
  function finishTyping() {
    if (
      shown.length > 0 &&
      searchState.query.trim() === searchState.shownQuery
    ) {
      rememberSearch(searchState.shownQuery)
    }
  }

  /** The results of the same text may already be there from typing. */
  function submit(query: string) {
    const isShown = shown.length > 0 && query.trim() === searchState.shownQuery
    if (searchState.mode === 'dict' && isShown) finishTyping()
    else performSearch(query)
  }

  function searchFor(query: string) {
    searchState.query = query
    performSearch(query)
  }

  let isDrawing = $state<boolean>(false)
  /** Not while pinyin or English is typed. */
  const canDraw = $derived(
    searchState.mode === 'dict' &&
      (!searchState.query || hasHanzi(searchState.query.slice(-1))),
  )

  /** Like typing it: only the finished word is worth remembering. */
  function addDrawn(char: string) {
    searchState.query += char
    performSearch(searchState.query, true)
  }

  function stopDrawing() {
    isDrawing = false
    finishTyping()
  }

  function changeMode(mode: SearchMode) {
    if (mode === searchState.mode) return
    searchState.mode = mode
    if (searchState.query.trim()) performSearch(searchState.query)
  }

  /** A search field drops the line breaks of what is pasted; the reader keeps them. */
  let pastedText = ''

  function readText() {
    const withoutBreaks = (text: string) => text.replaceAll(/\s/g, '')
    const isPasted =
      withoutBreaks(pastedText) === withoutBreaks(searchState.query)
    openText(isPasted ? pastedText : searchState.query)
    push('/reader')
  }

  let routeParameters = $derived.by(() => {
    return decodeQueryParams(router.querystring)
  })

  function followRoute({ mode, q }: typeof routeParameters) {
    const isLink = searchState.routeQuery.isNew(q)
    if (SearchModeArray.includes(mode as SearchMode)) {
      searchState.mode = mode as SearchMode
    } else if (isArriving && isLink) {
      // a link from another screen must not ask AI, which costs money
      searchState.mode = 'dict'
    }
    if (isLink) searchFor(q)
    // back to what is still here, but the field may have another text by now
    else if (isArriving && typeof q === 'string') searchState.query = q
    if (isArriving) refresh()
    isArriving = false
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
    value={searchState.mode}
    options={[
      { value: 'dict', label: 'Dictionary', icon: BookSearch },
      { value: 'ai', label: 'AI', icon: Bot },
    ]}
    onChange={changeMode}
    iconsOnly
  />
{/snippet}

{#snippet drawButton()}
  {#if canDraw}
    <button
      type="button"
      class="flex h-full w-11 shrink-0 items-center justify-center opacity-60"
      aria-label="Draw a character"
      onclick={() => (isDrawing = true)}
    >
      <PencilLine class="size-4" />
    </button>
  {/if}
{/snippet}

{#snippet askButton(query: string)}
  <button
    type="button"
    class="btn preset-tonal h-11 rounded-full px-6"
    onclick={() => {
      searchState.query = query
      changeMode('ai')
    }}
  >
    <Bot class="size-4" />
    Ask AI
  </button>
{/snippet}

{#snippet readButton()}
  <button
    type="button"
    class="btn preset-tonal h-11 shrink-0 rounded-full px-4 text-sm"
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
      placeholder={searchState.mode === 'dict' ? 'Search dictionary' : 'Ask AI'}
      bind:searchQuery={searchState.query}
      coloredBorder={searchState.mode === 'ai'}
      onSubmit={submit}
      onType={typedSearch.type}
      onLeave={finishTyping}
      leading={modeSwitch}
      isLeadingInline
      withoutIconOnPhones
      trailing={drawButton}
    />
  </div>

  <div
    class="flex flex-col gap-2 px-2 relative flex-1 min-h-0 w-full max-w-5xl mx-auto"
  >
    {#if searchState.isSearching}
      <LoadingBar />
    {/if}
    <p class="sr-only" role="status">{found}</p>
    {#if status || canRead || canRetry}
      <!-- one row, and only while there is something to say -->
      <div class="flex shrink-0 items-center gap-2">
        <p class="min-w-0 flex-1 pl-1 text-sm opacity-60" role="status">
          {status}
        </p>
        {#if canRetry}
          <button
            type="button"
            class="btn preset-tonal h-11 shrink-0 rounded-full px-4 text-sm"
            onclick={() =>
              needsKey ? openAiKey() : performSearch(searchState.query)}
          >
            {needsKey ? 'Add a key to ask AI' : 'Ask AI again'}
          </button>
        {/if}
        {#if canRead}{@render readButton()}{/if}
      </div>
    {/if}
    {#if shown.length > 0}
      <div class="flex-1 min-h-0">
        <!-- new results start at the top -->
        {#key shown}
          <SvelteVirtualList
            items={shown}
            defaultEstimatedItemHeight={380}
            bufferSize={3}
          >
            {#snippet renderItem(result, index)}
              {#if index > 0 && index === searchState.results.length}
                <h2 class="heading-band">Words of the text</h2>
              {/if}
              <div class="card preset-tonal rounded-lg overflow-hidden mb-2">
                <PhraseCard
                  phrase={result}
                  canCompare
                  addedKeys={searchState.addedKeys}
                  onAdded={(key) => searchState.addedKeys.add(key)}
                />
              </div>
            {/snippet}
          </SvelteVirtualList>
        {/key}
      </div>
    {:else if searchState.fruitlessQuery}
      <Notice text={`Nothing found for “${searchState.fruitlessQuery}”.`}>
        {#if searchState.mode === 'dict'}
          {@render askButton(searchState.fruitlessQuery)}
        {/if}
        {#if mayBeText(searchState.fruitlessQuery) && !isText(searchState.query)}
          {@render readButton()}
        {/if}
      </Notice>
    {:else if searchState.hasFailed && needsKey}
      <Notice
        text="Asking AI needs a key from you."
        action="Open settings"
        onAction={openAiKey}
      />
    {:else if searchState.hasFailed && searchState.query}
      <Notice
        text="The search did not work."
        action="Try again"
        onAction={() => performSearch(searchState.query)}
      />
    {:else if !searchState.query}
      <div
        class="animate-rise-in w-full max-w-2xl mx-auto min-h-0 overflow-y-auto"
      >
        {#if recentSearches.value.length > 0}
          <h2 class="heading-band">Recent searches</h2>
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

{#if isDrawing}
  <svelte:boundary>
    {const { default: DrawCharacterSheet } =
      await import('@/components/DrawCharacterSheet.svelte')}
    <DrawCharacterSheet
      text={searchState.query}
      onChoose={addDrawn}
      onClose={stopDrawing}
    />
    {#snippet pending()}<LoadingBar />{/snippet}
    {#snippet failed()}<LoadFailed />{/snippet}
  </svelte:boundary>
{/if}
