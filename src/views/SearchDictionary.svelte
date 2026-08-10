<script lang="ts">
  import llmData from '@/../data/mock/llmdict.json'
  import CharacterCard from '@/components/CharacterCard.svelte'
  import PhraseCard from '@/components/PhraseCard.svelte'
  import Spinner from '@/components/Spinner.svelte'
  import WordCard from '@/components/WordCard.svelte'
  import { DictionaryApi } from '@/lib/api'
  import type { Character } from '@/lib/dictionary/character'
  import type { BaseDictionaryEntry } from '@/lib/dictionary/dictionary'
  import { createPhraseFromLlm, type Phrase } from '@/lib/dictionary/phrase'
  import { createWordFromLlm, type Word } from '@/lib/dictionary/word'
  import {
    lookupDictionary,
    type LlmDictionaryEntry,
  } from '@/lib/llm/dictionaryLookup'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import { BookSearch, Bot, Search } from '@lucide/svelte'
  import { SegmentedControl } from '@skeletonlabs/skeleton-svelte'
  import { isEmpty, throttle } from 'radashi'
  import { cubicIn } from 'svelte/easing'
  import { fly } from 'svelte/transition'
  interface Props extends CustomElement {}
  let { class: className, ...rest }: Props = $props()

  async function performSearch() {
    if (isEmpty(searchQuery)) {
      searchResults = []
      return
    }
    isSearching = true
    clearSearchResults()

    if (searchMode === SearchModeArray[1]) {
      // AI search mode

      const lookupResult = await lookupDictionary([searchQuery])
      if (!lookupResult?.[0]?.entries) {
        console.error(
          'Error parsing LLM dictionary lookup result:',
          lookupResult,
        )
        isSearching = false
      }
      const llmResults = lookupResult?.[0]?.entries ?? []

      searchResults = llmResults.map((entry) => {
        if (entry.pos === 'phrase') {
          return createPhraseFromLlm(entry as unknown as LlmDictionaryEntry)
        } else {
          return createWordFromLlm(entry as unknown as LlmDictionaryEntry)
        }
      })
    } else if (searchMode === SearchModeArray[0]) {
      // Dictionary search mode
      const wordsResults = await DictionaryApi.search(searchQuery)
      searchResults = wordsResults
    }
    isSearching = false
  }
  const throttledSearch = throttle(
    { interval: 300, trailing: true },
    performSearch,
  )

  let searchResults = $state<BaseDictionaryEntry[]>([])
  let searchQuery = $state<string>('')

  function handleSearchSelection({ charText }: { charText: string }) {
    searchQuery = charText
  }
  const SearchModeArray = ['dict', 'ai'] as const
  type SearchMode = (typeof SearchModeArray)[number]
  let searchMode = $state<SearchMode>(SearchModeArray[0])
  let isSearching = $state<boolean>(false)
  function clearSearchResults() {
    searchResults = []
  }
  $effect(() => {
    let llmResults = llmData.flatMap(
      (entry) => entry.entries as LlmDictionaryEntry[],
    )

    searchResults = llmResults
      .map((entry) => {
        if (entry.pos === 'phrase') {
          return createPhraseFromLlm(entry as unknown as LlmDictionaryEntry)
        } else {
          return createWordFromLlm(entry as unknown as LlmDictionaryEntry)
        }
      })
      .filter(Boolean) as BaseDictionaryEntry[]
  })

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
          searchMode === SearchModeArray[1] &&
            'max-w-md bg-linear-120  from-violet-600 via-violet-600 to-pink-500 rounded-full',
        ]}
      >
        <input
          class={[
            'input ring-1  ',
            searchMode === SearchModeArray[1] && 'ring-transparent ',
          ]}
          type="search"
          placeholder={`Search ${searchMode === SearchModeArray[0] ? 'dictionary' : 'AI'}...`}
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
  <div class="flex flex-col gap-2 p-2 relative">
    {#if isSearching}
      <Spinner class="place-self-center absolute" sizeClass="size-20"></Spinner>
    {/if}
    {#each searchResults as result, index}
      <div
        in:fly={{
          x: 200,
          duration: 200,
          delay: Math.min(index * 20, 300),
          easing: cubicIn,
        }}
        class="card preset-tonal rounded-lg overflow-hidden"
      >
        {#if result.type === 'character'}
          <CharacterCard character={result as Character} />
        {:else if result.type === 'word'}
          <WordCard word={result as Word} {...commonPropsWordsPhrases} />
        {:else if result.type === 'phrase'}
          <PhraseCard phrase={result as Phrase} {...commonPropsWordsPhrases} />
        {/if}
      </div>
    {/each}
    <!-- Display search results here -->
  </div>
</div>
