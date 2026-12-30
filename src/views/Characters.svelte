<script lang="ts">
  import { hotkey } from '@/lib/shortcuts'
  import CharacterBands from '@/components/CharacterBands.svelte'
  import CharacterSheet from '@/components/CharacterSheet.svelte'
  import CharacterTiles from '@/components/CharacterTiles.svelte'
  import FilterChip from '@/components/FilterChip.svelte'
  import MainButton from '@/components/MainButton.svelte'
  import KnownBar from '@/components/KnownBar.svelte'
  import LoadingBar from '@/components/LoadingBar.svelte'
  import NextCharacters from '@/components/NextCharacters.svelte'
  import Notice from '@/components/Notice.svelte'
  import { CharactersApi } from '@/lib/api/characters'
  import { LocalDictionaryApi } from '@/lib/api/dictionary'
  import { countReadings } from '@/lib/characters/bands'
  import { STATUS_MARKS } from '@/lib/reader/reading'
  import { MEANING_PARTS } from '@/lib/characters/meaning-parts'
  import { countLearned } from '@/lib/characters/part-training'
  import { goRoute } from '@/routes'
  import type { CharactersDto } from '@/server/api/characters/characters.schema'
  import { characterOverview } from '@/stores/characters'
  import { partTraining } from '@/stores/parts'
  import { syncTraining } from '@/stores/training'
  import type { ComponentProps } from 'svelte'

  type Character = CharactersDto.OwnCharacter
  type Shown = 'known' | 'learning' | 'discover'

  const overview = $derived(characterOverview.value)
  let isLoading = $state<boolean>(true)
  /** Null shows all. */
  let shown = $state<Shown | null>(null)
  let open = $state.raw<Omit<
    ComponentProps<typeof CharacterSheet>,
    'onClose'
  > | null>(null)

  /** More are grouped, so that nobody has to scroll past all of them. */
  const MAX_UNGROUPED = 100

  const FILTERS: Record<Shown, (character: Character) => boolean> = {
    known: ({ isKnown }) => isKnown,
    learning: ({ isKnown }) => !isKnown,
    discover: ({ isKnown, others }) => isKnown && others.length > 0,
  }
  const LABELS: Record<Shown, string> = {
    known: 'Known',
    learning: 'Learning',
    discover: 'More to discover',
  }

  const characters = $derived(overview?.characters ?? [])
  const known = $derived(characters.filter(FILTERS.known).length)
  const visible = $derived(
    shown ? characters.filter(FILTERS[shown]) : characters,
  )
  const hasSeveralReadings = $derived(
    visible.some((character) => countReadings(character).total > 1),
  )
  const canTrain = $derived(characters.some(({ isReviewed }) => isReviewed))

  async function load() {
    isLoading = true
    characterOverview.value =
      (await CharactersApi.overview()) ?? characterOverview.value
    isLoading = false
  }
  load()
  syncTraining()

  function select({ char, readings, others, isReviewed }: Character) {
    const own = readings.filter(({ isKnown }) => isKnown)
    open = {
      char,
      canTrain: isReviewed,
      readings: (own.length ? own : readings).map(({ pinyin }) => pinyin),
      others: [
        ...readings
          .filter(({ isKnown }) => own.length && !isKnown)
          .map(({ pinyin }) => pinyin),
        ...others,
      ],
    }
  }

  // words can be added in the sheet
  let loadedChanges = LocalDictionaryApi.changes
  function close() {
    open = null
    if (loadedChanges === LocalDictionaryApi.changes) return
    loadedChanges = LocalDictionaryApi.changes
    load()
  }
</script>

<div class="page">
  {#if isLoading}
    <LoadingBar />
  {/if}
  <h1 class="page-title pb-4">Characters</h1>

  {#if overview}
    {const { common, next } = $derived(overview)}
    <div class="animate-rise-in grid grid-cols-[minmax(0,1fr)] gap-6">
      {#if characters.length}
        <section class="grid gap-3" aria-label="What you know">
          <p>
            <span class="text-3xl font-semibold tabular-nums">{known}</span>
            known, {characters.length - known} learning
          </p>
          <KnownBar
            {known}
            learning={characters.length - known}
            total={characters.length}
          />
          {#if common.of >= 100}
            <p class="text-sm opacity-80">
              You know {common.known} of the {common.of} most common characters.
            </p>
          {/if}
          {#if canTrain}
            <MainButton
              keys={hotkey('Enter')}
              onclick={() => goRoute('/characters/train')}
            >
              Train characters
            </MainButton>
          {/if}
        </section>
      {:else}
        <Notice
          text="The characters of your words will be here. Add some words first."
          action="Find words"
          onAction={() => goRoute('/search')}
        />
      {/if}

      {const learned = $derived(countLearned(partTraining.value))}
      <section class="grid gap-1" aria-label="Common parts">
        <MainButton isSecond onclick={() => goRoute('/characters/parts')}>
          Learn common parts
        </MainButton>
        <p class="text-center text-sm opacity-70">
          {#if learned}
            You know {learned} of {MEANING_PARTS.length}, such as
          {:else}
            {MEANING_PARTS.length} that hint at the meaning, such as
          {/if}
          <span lang="zh">{MEANING_PARTS[2]!.char}</span>
          {MEANING_PARTS[2]!.meaning}
        </p>
      </section>

      {#if next.length}
        <NextCharacters
          characters={next}
          onSelect={({ char, pinyin }) => (open = { char, readings: [pinyin] })}
        />
      {/if}

      {#if characters.length}
        <section class="grid gap-2" aria-label="Your characters">
          <h2 class="heading text-lg">Your characters</h2>
          <div class="flex flex-wrap gap-x-2" role="group" aria-label="Show">
            {#each ['known', 'learning', 'discover'] as const as filter (filter)}
              <FilterChip
                isOn={shown === filter}
                onclick={() => (shown = shown === filter ? null : filter)}
              >
                {LABELS[filter]}
                <span class="opacity-70">
                  {characters.filter(FILTERS[filter]).length}
                </span>
              </FilterChip>
            {/each}
          </div>
          {#if shown === 'discover'}
            <p class="text-sm opacity-70">
              You know these with one reading. Common words use them with
              another one too.
            </p>
          {:else}
            <p class="text-sm">
              <span
                class={['rounded-t-xs border-b-2 px-1', STATUS_MARKS.learning]}
              >
                Learning
              </span>
              <span class="opacity-70">
                = you do not know any word with it yet. Without a color, you
                know at least one.
              </span>
              {#if hasSeveralReadings}
                <span class="opacity-70">
                  Dots are common readings, filled if you know them.
                </span>
              {/if}
            </p>
          {/if}
          {#if visible.length > MAX_UNGROUPED}
            <CharacterBands
              {characters}
              isShown={shown ? FILTERS[shown] : () => true}
              onSelect={select}
            />
          {:else}
            {#key shown}
              <CharacterTiles characters={visible} onSelect={select} />
            {/key}
          {/if}
          {#if !visible.length}
            <p class="text-sm opacity-70" role="status">There are none now.</p>
          {/if}
        </section>
      {/if}
    </div>
  {:else if !isLoading}
    <Notice
      text="The characters could not be loaded."
      action="Try again"
      onAction={load}
    />
  {/if}
</div>

{#if open}
  <CharacterSheet {...open} onClose={close} />
{/if}
