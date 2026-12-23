<script lang="ts">
  import Flashcard from '@/components/Flashcard.svelte'
  import LoadingBar from '@/components/LoadingBar.svelte'
  import SearchInput from '@/components/SearchInput.svelte'
  import SearchModeSwitch from '@/components/SearchModeSwitch.svelte'
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { CardList } from '@/lib/flashcard/card-list.svelte'
  import { groupByDay } from '@/lib/flashcard/knowledge'
  import { PAGE_SIZE } from '@/lib/flashcard/pages'
  import { pushWithQueryParams } from '@/lib/query-params'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import SvelteVirtualList from '@humanspeak/svelte-virtual-list'
  import { CalendarClock, LibraryBig } from '@lucide/svelte'

  interface Props extends CustomElement {}
  type LibraryMode = 'all' | 'scheduled'

  let { class: className, ...rest }: Props = $props()

  const SCHEDULED_DAYS = 7

  const lists: Record<LibraryMode, CardList> = {
    all: new CardList((query, page) =>
      FlashcardsApi.getFlashcards(query, page),
    ),
    scheduled: new CardList((phraseQuery, page) =>
      FlashcardsApi.getScheduledFlashcards(SCHEDULED_DAYS, {
        phraseQuery,
        offset: 0,
        limit: PAGE_SIZE,
        intervals: false,
        ...page,
      }),
    ),
  }

  let mode = $state<LibraryMode>('all')
  let searchQuery = $state<string>('')

  const list = $derived(lists[mode])
  const total = $derived(list.page?.total ?? 0)
  const rows = $derived.by(() => {
    const cards = list.page?.items ?? []
    return mode === 'scheduled'
      ? groupByDay(cards)
      : cards.map((card) => ({ card, heading: null }))
  })

  function performSearch(query: string) {
    list.load(query.trim())
  }

  function changeMode(next: LibraryMode) {
    if (next === mode) return
    mode = next
    const query = searchQuery.trim()
    // what is due changes with time
    if (next === 'scheduled' || !list.page || list.query !== query) {
      list.load(query)
    }
  }

  function replaceFlashcard(updated: FlashcardDto.Output.Get) {
    lists.all.replace(updated)
    lists.scheduled.replace(updated)
  }

  function dropFlashcard(id: number) {
    lists.all.remove(id)
    lists.scheduled.remove(id)
  }

  performSearch('')
</script>

{#snippet modeSwitch()}
  <SearchModeSwitch
    value={mode}
    options={[
      { value: 'all', label: 'All', icon: LibraryBig },
      { value: 'scheduled', label: 'Scheduled', icon: CalendarClock },
    ]}
    onChange={changeMode}
  />
{/snippet}

{#snippet notice(text: string, action?: string, onAction?: () => void)}
  <div class="animate-rise-in flex flex-col items-center gap-4 pt-8">
    <p class="text-center opacity-70 wrap-anywhere">{text}</p>
    {#if action}
      <button
        type="button"
        class="btn preset-tonal rounded-full px-6"
        onclick={onAction}
      >
        {action}
      </button>
    {/if}
  </div>
{/snippet}

<div
  class={[
    'card preset-filled-surface-50-950 rounded-lg h-full overflow-hidden flex flex-col',
    className,
  ]}
  {...rest}
>
  <div class="p-2">
    <SearchInput
      placeholder={mode === 'all' ? 'Search library' : 'Search scheduled'}
      bind:searchQuery
      onSubmit={performSearch}
      leading={modeSwitch}
    />
  </div>
  <div
    class="flex flex-col gap-2 px-2 relative flex-1 min-h-0 w-full max-w-5xl mx-auto"
  >
    {#if list.isLoading}
      <LoadingBar />
    {/if}
    {#if list.hasFailed}
      {@render notice('Your words could not be loaded.', 'Try again', () =>
        list.load(list.query),
      )}
    {:else if rows.length > 0}
      <p class="text-center text-sm opacity-50">
        {total} result{total > 1 ? 's' : ''} found
      </p>
      <!-- only the cards on screen exist; each mode starts at the top -->
      {#key mode}
        <div class="flex-1 min-h-0">
          <SvelteVirtualList
            items={rows}
            itemKey={(row) => row.card.id}
            defaultEstimatedItemHeight={280}
            bufferSize={3}
            onLoadMore={() => list.loadMore()}
            hasMore={list.hasMore}
          >
            {#snippet renderItem({ card, heading })}
              {#if heading}
                <h2 class="px-1 pt-2 pb-1 text-sm font-medium opacity-70">
                  {heading}
                </h2>
              {/if}
              <Flashcard
                class="mb-2"
                flashcard={card}
                onChanged={replaceFlashcard}
                onRemoved={dropFlashcard}
              />
            {/snippet}
          </SvelteVirtualList>
        </div>
      {/key}
    {:else if list.page}
      {#if list.query && mode === 'all'}
        {@render notice(
          `Nothing found for “${list.query}”.`,
          'Search the dictionary',
          () => pushWithQueryParams('/search', { q: list.query }),
        )}
      {:else if list.query}
        {@render notice(`Nothing scheduled matches “${list.query}”.`)}
      {:else if mode === 'all'}
        {@render notice('Your library is empty.', 'Find words to add', () =>
          pushWithQueryParams('/search'),
        )}
      {:else}
        {@render notice(`Nothing is due in the next ${SCHEDULED_DAYS} days.`)}
      {/if}
    {/if}
  </div>
</div>
