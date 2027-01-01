<script lang="ts">
  import AddableWord from '@/components/AddableWord.svelte'
  import ChoiceSheet from '@/components/ChoiceSheet.svelte'
  import FilterChip from '@/components/FilterChip.svelte'
  import GrammarChapterHeading from '@/components/GrammarChapterHeading.svelte'
  import GrammarLevelSheet from '@/components/GrammarLevelSheet.svelte'
  import GrammarRow from '@/components/GrammarRow.svelte'
  import { GRAMMAR_STATES } from '@/components/GrammarStateButtons.svelte'
  import GrammarSuggestion from '@/components/GrammarSuggestion.svelte'
  import LazyPopup from '@/components/LazyPopup.svelte'
  import LoadingBar from '@/components/LoadingBar.svelte'
  import Notice from '@/components/Notice.svelte'
  import SectionNav from '@/components/SectionNav.svelte'
  import SearchInput from '@/components/SearchInput.svelte'
  import {
    filterChapters,
    neededWords,
    type CatalogueEntry,
  } from '@/lib/grammar/grammar'
  import { count } from '@/lib/count'
  import { chapters } from '@/lib/grammar/catalogue'
  import { grammarPoints } from '@/lib/grammar/points'
  import { searchPoints } from '@/lib/grammar/search'
  import { scrollSteadily, topWithin } from '@/lib/steady-scroll'
  import {
    GrammarStates,
    suggestPoint,
    type GrammarState,
  } from '@/lib/grammar/states'
  import {
    grammarList,
    grammarStates,
    loadGrammarStates,
    pointWords,
  } from '@/stores/grammar'
  import ChevronDown from '@lucide/svelte/icons/chevron-down'
  import CheckCheck from '@lucide/svelte/icons/check-check'
  import Dumbbell from '@lucide/svelte/icons/dumbbell'
  import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical'
  import Plus from '@lucide/svelte/icons/plus'
  import { practiceMeasureWords } from '@/stores/links'
  import { Menu } from '@skeletonlabs/skeleton-svelte'
  import { goRoute } from '@/routes'
  import { push } from 'svelte-spa-router'
  import { untrack } from 'svelte'
  import { SvelteSet } from 'svelte/reactivity'

  const shownList = $derived(grammarList.value)
  const written = filterChapters(chapters, ({ id }) => grammarPoints.has(id))
  const levels = [
    ...new Set(written.flatMap(({ points }) => points.map((p) => p.level))),
  ].sort()

  const states = $derived(grammarStates.value ?? {})
  /** Changed since the filter was: they stay, so that the list does not jump under the finger. */
  const changedIds = new SvelteSet<string>()
  let isChoosingLevel = $state<boolean>(false)

  const isShown = ({ id, level }: CatalogueEntry) =>
    (shownList.level === null || level === shownList.level) &&
    (shownList.state === null ||
      changedIds.has(id) ||
      (states[id] ?? 'new') === shownList.state)
  const visible = $derived(filterChapters(written, isShown))
  const query = $derived(shownList.query.trim())
  const found = $derived(searchPoints(query, visible, grammarPoints))
  /** What is on the screen, also for its missing words. */
  const shownPoints = $derived(
    query ? found : visible.flatMap(({ points }) => points),
  )

  const words = pointWords.value
  // what was added before is in the library when the words have been loaded again
  words.addedKeys.clear()
  const needed = new Map(
    [...grammarPoints.values()].map((point) => [point.id, neededWords(point)]),
  )
  const load = () => words.load([...needed.values()].flat())
  load()

  let hasStatesFailed = $state<boolean>(false)
  async function loadStates() {
    hasStatesFailed = false
    hasStatesFailed = !(await loadGrammarStates())
  }
  loadStates()

  const missingOf = (id: string) => words.missing(needed.get(id) ?? []).length
  const suggestion = $derived(
    grammarStates.value && words.state === 'ready'
      ? suggestPoint(written, states, (id) =>
          words.hasAll(needed.get(id) ?? []),
        )
      : undefined,
  )
  const isLoading = $derived(words.state === 'loading' || !grammarStates.value)
  /** Without the states of before, nothing can be changed. */
  const lacksStates = $derived(hasStatesFailed && !grammarStates.value)

  const neededHere = $derived(
    shownPoints.map(({ id, title }) => ({
      title,
      words: needed.get(id) ?? [],
    })),
  )
  const missing = $derived(
    words.missing(neededHere.flatMap(({ words }) => words)),
  )
  /** Those just added stay, so that the list does not jump. */
  const listed = $derived.by(() => {
    const titles = new Map<number, string[]>()
    const entries = neededHere.flatMap(({ title, words: own }) =>
      own.flatMap((word) => {
        const entry = words.entry(word)
        if (!entry) return []
        const known = titles.get(entry.id)
        if (known) known.push(title)
        else titles.set(entry.id, [title])
        return known ? [] : [entry]
      }),
    )
    return entries
      .filter(
        (entry) => missing.includes(entry) || words.addedKeys.has(entry.key),
      )
      .map((entry) => ({
        entry,
        reason: [...new Set(titles.get(entry.id))].join(', '),
      }))
  })

  let screen = $state<HTMLElement>()

  const rowsIn = (list: HTMLElement) => [
    ...list.querySelectorAll<HTMLElement>('[data-point]'),
  ]

  function readPosition() {
    const main = screen?.closest('main')
    if (!screen || !main) return { scrollTop: 0, firstPoint: null }
    const { scrollTop } = main
    const first = rowsIn(screen).find(
      (row) => topWithin(main, row) >= scrollTop,
    )
    const id = first?.dataset.point
    return {
      scrollTop,
      firstPoint:
        first && id && scrollTop
          ? { id, top: topWithin(main, first) - scrollTop }
          : null,
    }
  }

  function open(id: string) {
    change(readPosition())
    push(`/grammar/${id}`)
  }

  const restorePosition = (list: HTMLElement) =>
    untrack(() => {
      const main = list.closest('main')
      const { scrollTop, firstPoint } = grammarList.value
      // missing if it does not fit the filter anymore
      const first = rowsIn(list).find(
        ({ dataset }) => dataset.point === firstPoint?.id,
      )
      if (!main) return
      scrollSteadily(() =>
        main.scrollTo({
          top:
            first && firstPoint
              ? topWithin(main, first) - firstPoint.top
              : scrollTop,
        }),
      )
    })

  function change(part: Partial<typeof shownList>) {
    if ('level' in part || 'state' in part) changedIds.clear()
    grammarList.value = { ...shownList, ...part }
  }

  const ALL = { value: 'all', label: 'All' }
  const filters = $derived([
    {
      name: 'HSK',
      value: `${shownList.level ?? 'all'}`,
      options: [
        ALL,
        ...levels.map((level) => ({ value: `${level}`, label: `${level}` })),
      ],
      onChange: (value: string) =>
        change({ level: value === 'all' ? null : Number(value) }),
    },
    {
      name: 'State',
      value: shownList.state ?? 'all',
      options: [
        ALL,
        { value: 'new', label: 'New' },
        ...GrammarStates.map((value) => ({
          value,
          label: GRAMMAR_STATES[value].label,
        })),
      ],
      onChange: (value: string) =>
        change({
          state: value === 'all' ? null : (value as GrammarState | 'new'),
        }),
    },
  ])
  let openFilter = $state<string | null>(null)
  /** Whole chapters, for how much of each is learned. */
  const chapterPoints = new Map(
    written.map(({ title, points }) => [title, points]),
  )
</script>

{#snippet row(entry: CatalogueEntry)}
  <GrammarRow
    {entry}
    missing={missingOf(entry.id)}
    onOpen={() => open(entry.id)}
    onChanged={() => changedIds.add(entry.id)}
  />
{/snippet}

<div class="page" bind:this={screen} {@attach restorePosition}>
  {#if words.state === 'loading'}<LoadingBar />{/if}
  <!-- All boxes share their edges, and all text starts 14px inside of them, on one line. -->
  <div class="flex items-center justify-between gap-2 pb-3">
    <h1 class="page-title pl-3.5">Grammar</h1>
    <div class="flex items-center">
      <!-- short, as the row has no room for more -->
      <button
        type="button"
        class="btn preset-tonal mr-2 h-11 px-3.5"
        aria-label="Practice measure words"
        title="Practice measure words"
        onclick={practiceMeasureWords}
      >
        <span lang="zh">个?</span>
      </button>
      <button
        type="button"
        class="btn preset-filled-primary-500 h-11 px-5"
        onclick={() => goRoute('/grammar/practice')}
      >
        <Dumbbell class="size-4" />
        Practice
      </button>
      <!-- used once or twice, so it does not compete with practicing -->
      <LazyPopup
        kind="menu"
        onSelect={() => (isChoosingLevel = true)}
        class="btn-icon -mr-3 size-11 shrink-0 opacity-60"
        aria-label="More actions"
        title="More actions"
      >
        {#snippet trigger()}<EllipsisVertical class="size-4" />{/snippet}
        <Menu.Content class="animate-rise-in">
          <Menu.Item value="level" class="h-11" disabled={!grammarStates.value}>
            <CheckCheck class="size-4" />
            <Menu.ItemText>I know a level…</Menu.ItemText>
          </Menu.Item>
        </Menu.Content>
      </LazyPopup>
    </div>
  </div>
  {#if lacksStates}
    <Notice
      text="What you have learned could not be loaded."
      action="Try again"
      onAction={loadStates}
    />
  {:else if shownList.tab === 'points' && !query && (suggestion || isLoading)}
    <!-- the place is kept while loading -->
    <div class="mb-3 h-21">
      {#if suggestion}
        {const entry = $derived(suggestion)}
        <GrammarSuggestion
          {entry}
          onOpen={() => open(entry.id)}
          onChanged={() => changedIds.add(entry.id)}
        />
      {/if}
    </div>
  {/if}
  <SearchInput
    class="-mx-0.5! w-[calc(100%+0.25rem)]! max-w-none!"
    placeholder="Search grammar"
    bind:searchQuery={() => shownList.query, (query) => change({ query })}
    onSubmit={() => {}}
  />
  <div class="flex flex-wrap gap-x-1.5 py-1" role="group" aria-label="Filters">
    {#each filters as { name, value, options } (name)}
      {const label = $derived(
        options.find((option) => option.value === value)?.label ?? value,
      )}
      <FilterChip
        isOn={value !== 'all'}
        label={`${name}: ${label}. Change`}
        onclick={() => (openFilter = name)}
      >
        {name}: {label.toLowerCase()}
        <ChevronDown class="size-4 shrink-0" />
      </FilterChip>
    {/each}
    <!-- stays while its words are shown, as the way back -->
    {#if missing.length || shownList.tab === 'words'}
      <FilterChip
        isOn={shownList.tab === 'words'}
        label={count(missing.length, 'missing word')}
        onclick={() =>
          change({ tab: shownList.tab === 'words' ? 'points' : 'words' })}
      >
        {missing.length} missing
      </FilterChip>
    {/if}
  </div>

  {#if shownList.tab === 'points'}
    {#if !shownPoints.length}
      <Notice text="No grammar points fit." />
    {:else if query}
      <ul class="animate-rise-in divide-y divide-surface-300-700 pt-2">
        {#each found as entry (entry.id)}{@render row(entry)}{/each}
      </ul>
    {:else}
      <SectionNav
        title="Chapters"
        sections={visible.map(({ title, points }) => ({
          title,
          detail: count(points.length, 'point'),
        }))}
      />
      {#each visible as { title, points } (title)}
        <!-- the margin leaves room for the chapter that stays at the top -->
        <section
          data-section={title}
          class="animate-rise-in scroll-mt-11 pt-3"
          aria-label={title}
        >
          <GrammarChapterHeading
            {title}
            points={chapterPoints.get(title) ?? points}
          />
          <ul class="divide-y divide-surface-300-700">
            {#each points as entry (entry.id)}{@render row(entry)}{/each}
          </ul>
        </section>
      {/each}
    {/if}
  {:else if words.state === 'failed'}
    <Notice
      text="The words could not be loaded."
      action="Try again"
      onAction={load}
    />
  {:else if listed.length}
    <div class="animate-rise-in pt-3">
      <div class="flex min-h-11 items-center justify-between gap-2 pl-3.5">
        <p class="text-sm">
          Words that these points need and your library lacks
        </p>
        {#if missing.length}
          <button
            type="button"
            class="btn preset-tonal h-11 shrink-0 px-3.5 text-sm"
            disabled={words.isAdding}
            onclick={() => words.add(missing)}
          >
            <Plus class="size-4" />
            Add all {missing.length}
          </button>
        {/if}
      </div>
      <ul class="pl-3.5">
        {#each listed as { entry, reason } (entry.id)}
          <AddableWord
            word={entry}
            {reason}
            addedKeys={words.addedKeys}
            isDisabled={words.isAdding}
            onAdd={() => words.add([entry])}
            onAdded={(key) => words.addedKeys.add(key)}
          />
        {/each}
      </ul>
    </div>
  {:else if words.state === 'ready'}
    <Notice text="You have all words that these points need." />
  {/if}
</div>

{#each filters as { name, value, options, onChange } (name)}
  {#if openFilter === name}
    <ChoiceSheet
      title={name}
      {options}
      {value}
      onChoose={onChange}
      onClose={() => (openFilter = null)}
    />
  {/if}
{/each}

{#if isChoosingLevel}
  <GrammarLevelSheet
    {levels}
    onChanged={() => changedIds.clear()}
    onClose={() => (isChoosingLevel = false)}
  />
{/if}
