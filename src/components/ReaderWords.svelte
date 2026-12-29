<!-- What to look at before reading a text: words and grammar that are new or still being learned. -->
<script lang="ts">
  import type { LoadedText } from '@/lib/reader/loaded-text.svelte'
  import { nearEnd } from '@/lib/near-end'
  import type { WordToPrepare } from '@/lib/reader/words-to-prepare'
  import type { ReaderDto } from '@/server/api/reader/reader.schema'
  import ChevronsDownUp from '@lucide/svelte/icons/chevrons-down-up'
  import ChevronsUpDown from '@lucide/svelte/icons/chevrons-up-down'
  import { SvelteSet } from 'svelte/reactivity'
  import ActionButton from './ActionButton.svelte'
  import ChineseWord from './ChineseWord.svelte'
  import NewWordActions from './NewWordActions.svelte'
  import PrepareText from './PrepareText.svelte'
  import ReaderGrammar from './ReaderGrammar.svelte'
  import ReaderWordRow from './ReaderWordRow.svelte'

  interface Props {
    loaded: LoadedText
  }
  let { loaded }: Props = $props()

  type Entry = WordToPrepare<ReaderDto.Word>

  const groups = $derived(loaded.groups)
  const sections = $derived(
    [
      { title: 'Key words', entries: groups.key },
      { title: 'New', entries: groups.other },
      { title: 'Learning', entries: groups.weak },
    ].filter(({ entries }) => entries.length),
  )
  const rows = $derived(
    sections.flatMap(({ title, entries }) =>
      entries.map((entry, index) => ({ entry, title: index ? '' : title })),
    ),
  )

  /** After the key words, because the other words can be many; before all if there are only key words. */
  const grammarPlace = $derived(
    groups.key.length < rows.length ? groups.key.length : 0,
  )

  const chosenIds = new SvelteSet<number>()
  const chosen = $derived(
    groups.fresh.map(({ word }) => word).filter(({ id }) => chosenIds.has(id)),
  )
  const isAllChosen = $derived(chosen.length === groups.fresh.length)

  /** Opened or closed by itself, against what holds for all. */
  const exceptions = new SvelteSet<number>()
  let isAllOpen = $state<boolean>(false)

  /** Cards take long to draw, so only what is nearly in view is drawn. */
  const ROWS_PER_STEP = 15
  let rowCount = $state<number>(ROWS_PER_STEP)
  let scroller = $state<HTMLElement>()

  const isOpen = ({ word }: Entry) => isAllOpen !== exceptions.has(word.id)

  function toggleIn(ids: SvelteSet<number>, id: number) {
    if (!ids.delete(id)) ids.add(id)
  }

  function toggleAllOpen() {
    isAllOpen = !isAllOpen
    exceptions.clear()
    rowCount = ROWS_PER_STEP
    scroller?.scrollTo({ top: 0 })
  }

  function toggleAllChosen() {
    if (isAllChosen) chosenIds.clear()
    else for (const { word } of groups.fresh) chosenIds.add(word.id)
  }
</script>

<div bind:this={scroller} class="min-h-0 flex-1 overflow-y-auto pb-4">
  <div class="px-3 pt-2 pb-2"><PrepareText {loaded} /></div>
  {#if !rows.length}
    <ReaderGrammar {loaded} />
    <p class="animate-rise-in p-8 text-center opacity-70">
      You know every word of this text.
    </p>
  {:else}
    <div class="flex justify-end gap-1.5 px-3 pb-1.5">
      <ActionButton onclick={toggleAllOpen}>
        {#if isAllOpen}
          <ChevronsDownUp class="size-4" />
          Collapse all
        {:else}
          <ChevronsUpDown class="size-4" />
          Expand all
        {/if}
      </ActionButton>
      {#if groups.fresh.length}
        <ActionButton onclick={toggleAllChosen}>
          {isAllChosen ? 'Choose none' : 'Choose all new'}
        </ActionButton>
      {/if}
    </div>
    <ul>
      {#each rows.slice(0, rowCount) as { entry, title }, index (entry.word.id)}
        <li>
          {#if index === grammarPlace}<ReaderGrammar {loaded} />{/if}
          {#if title}<h2 class="heading-band">{title}</h2>{/if}
          <ReaderWordRow
            {entry}
            {loaded}
            isOpen={isOpen(entry)}
            isChosen={chosenIds.has(entry.word.id)}
            onToggle={() => toggleIn(exceptions, entry.word.id)}
            onChoose={() => toggleIn(chosenIds, entry.word.id)}
          />
        </li>
      {/each}
    </ul>
  {/if}
  {#if rowCount < rows.length}
    {#key rowCount}
      <div {@attach nearEnd(scroller, () => (rowCount += ROWS_PER_STEP))}></div>
    {/key}
  {:else if groups.names.length}
    <h2 class="heading-band">Names</h2>
    <ul class="px-3 py-1">
      {#each groups.names as { name, who } (name)}
        <li class="flex min-h-11 items-center gap-3">
          <span class="flex gap-1" lang="zh">
            {#each loaded.piecesOfName(name) as piece}
              <ChineseWord text={piece.text} pinyin={piece.pinyin} />
            {/each}
          </span>
          <span class="min-w-0 text-sm opacity-80">{who}</span>
        </li>
      {/each}
    </ul>
  {/if}
</div>
{#if groups.fresh.length}
  <NewWordActions
    {chosen}
    onAdd={loaded.addAll}
    onKnown={(words) => loaded.setKnown(words, true)}
    onDone={() => chosenIds.clear()}
  />
{/if}
