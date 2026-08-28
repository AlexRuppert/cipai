<script lang="ts">
  import Flashcard from '@/components/Flashcard.svelte'
  import Spinner from '@/components/Spinner.svelte'
  import type { TagCreateInput } from '@/components/TagsPicker.svelte'
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { TagsApi } from '@/lib/api/tags'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import { CalendarClock, Search } from '@lucide/svelte'
  import { SegmentedControl } from '@skeletonlabs/skeleton-svelte'
  import { isEmpty, throttle } from 'radashi'
  interface Props extends CustomElement {}
  type LibraryMode = 'all' | 'scheduled'

  let { class: className, ...rest }: Props = $props()

  async function performSearch() {
    isSearching = true
    clearSearchResults()
    searchResults = (await FlashcardsApi.getFlashcards(searchQuery)) ?? []
    isSearching = false
  }

  async function loadScheduledFlashcards() {
    isSearching = true
    scheduledResults = (await FlashcardsApi.getScheduledFlashcards(7)) ?? []
    isSearching = false
  }

  const throttledSearch = throttle(
    { interval: 300, trailing: true },
    performSearch,
  )

  let libraryMode = $state<LibraryMode>('all')
  let searchResults = $state<FlashcardDto.Output.Get[]>([])
  let scheduledResults = $state<FlashcardDto.Output.Get[]>([])
  let searchQuery = $state<string>('')

  let isSearching = $state<boolean>(false)
  function clearSearchResults() {
    searchResults = []
  }

  let displayResults = $derived(
    libraryMode === 'scheduled' ? scheduledResults : searchResults,
  )

  $effect(() => {})

  performSearch()
</script>

<div
  class={[
    'card preset-filled-surface-50-950 rounded-lg overflow-hidden',
    className,
  ]}
  {...rest}
>
  <div class="flex flex-col gap-3 p-2">
    <SegmentedControl
      defaultValue="all"
      value={libraryMode}
      onValueChange={({ value }) => {
        libraryMode = value as LibraryMode
        if (libraryMode === 'scheduled') {
          loadScheduledFlashcards()
        }
      }}
    >
      <SegmentedControl.Control class="p-1">
        <SegmentedControl.Indicator />
        <SegmentedControl.Item
          value="all"
          title="All flashcards"
          aria-label="All flashcards"
        >
          <SegmentedControl.ItemText>
            <span class="flex items-center gap-2">All</span>
          </SegmentedControl.ItemText>
          <SegmentedControl.ItemHiddenInput />
        </SegmentedControl.Item>
        <SegmentedControl.Item
          value="scheduled"
          title="Scheduled review"
          aria-label="Scheduled review"
        >
          <SegmentedControl.ItemText>
            <span class="flex items-center gap-2">
              <CalendarClock class="size-4" />
              Scheduled
            </span>
          </SegmentedControl.ItemText>
          <SegmentedControl.ItemHiddenInput />
        </SegmentedControl.Item>
      </SegmentedControl.Control>
    </SegmentedControl>

    {#if libraryMode === 'all'}
      <div class={['flex place-items-center gap-2 flex-col sm:flex-row']}>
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
    {/if}
  </div>
  <div class="flex flex-col gap-2 p-2 relative min-h-20">
    {#if isSearching}
      <Spinner class="place-self-center absolute" sizeClass="size-24"></Spinner>
    {/if}
    {#if displayResults.length > 0 && !isSearching}
      <p class="text-center text-sm opacity-50">
        {displayResults.length} result{displayResults.length > 1 ? 's' : ''} found
      </p>
    {/if}
    {#if !isSearching && displayResults.length === 0}
      <p class="text-center text-sm opacity-50">
        {libraryMode === 'scheduled'
          ? 'No flashcards are scheduled for review in the next 7 days.'
          : 'No flashcards found.'}
      </p>
    {/if}
    {#each displayResults as result}
      <Flashcard
        flashcard={result}
        onPhraseClick={(flashcard) => {
          console.log('Clicked phrase:', flashcard.phrase)
        }}
      />
    {/each}
  </div>
</div>
