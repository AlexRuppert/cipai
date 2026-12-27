<!-- The user's characters in bands by how common they are, so that thousands fit a short page. -->
<script lang="ts">
  import { groupByPlace, type Band } from '@/lib/characters/bands'
  import type { CharactersDto } from '@/server/api/characters/characters.schema'
  import ChevronDown from '@lucide/svelte/icons/chevron-down'
  import ChevronsDownUp from '@lucide/svelte/icons/chevrons-down-up'
  import ChevronsUpDown from '@lucide/svelte/icons/chevrons-up-down'
  import CharacterTiles from './CharacterTiles.svelte'
  import KnownBar from './KnownBar.svelte'

  type Character = CharactersDto.OwnCharacter

  interface Props {
    characters: Character[]
    /** Limits what the bands show, not what their bars count. */
    isShown: (character: Character) => boolean
    onSelect: (character: Character) => void
  }
  let { characters, isShown, onSelect }: Props = $props()

  const groups = $derived(groupByPlace(characters))
  const bands = $derived(
    groups
      .map((band) => ({ ...band, shown: band.characters.filter(isShown) }))
      .filter(({ shown }) => shown.length),
  )
  /** Null until the user opens or closes one: then the first that is not complete is open. */
  let chosen = $state.raw<ReadonlySet<number> | null>(null)
  const open = $derived(
    chosen ??
      new Set(
        bands
          .filter(({ known, size }) => known < size)
          .slice(0, 1)
          .map(({ from }) => from),
      ),
  )

  const isAllOpen = $derived(bands.every(({ from }) => open.has(from)))

  const nameOf = ({ from, to }: Band<Character>) =>
    to ? `${from}–${to}` : 'Rarer'

  function toggle(from: number, header: HTMLElement) {
    const item = header.parentElement!
    const isStuck =
      item.getBoundingClientRect().top < header.getBoundingClientRect().top
    // otherwise closing a long list would leave the user far below it
    if (open.has(from) && isStuck) item.scrollIntoView()
    chosen = open.symmetricDifference(new Set([from]))
  }
</script>

<div class="flex items-center gap-3">
  <p class="min-w-0 flex-1 text-sm opacity-70">
    Grouped by how common they are: 1–100 are the 100 most common.
  </p>
  <button
    type="button"
    class="btn-icon size-11 shrink-0 opacity-70"
    aria-label={isAllOpen ? 'Collapse all groups' : 'Expand all groups'}
    title={isAllOpen ? 'Collapse all' : 'Expand all'}
    onclick={() =>
      (chosen = new Set(isAllOpen ? [] : groups.map(({ from }) => from)))}
  >
    {#if isAllOpen}
      <ChevronsDownUp class="size-5" />
    {:else}
      <ChevronsUpDown class="size-5" />
    {/if}
  </button>
</div>
<ul class="grid grid-cols-[minmax(0,1fr)] gap-1">
  {#each bands as band (band.from)}
    {const { from, to, known, learning, size, shown } = $derived(band)}
    {const isOpen = $derived(open.has(from))}
    <li>
      <button
        type="button"
        class="sticky top-0 z-10 grid min-h-14 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 bg-surface-50-950/92 py-2 text-left backdrop-blur-md"
        aria-expanded={isOpen}
        onclick={(event) => toggle(from, event.currentTarget)}
      >
        <span class="flex items-baseline justify-between gap-3 pb-1.5">
          <span class="font-medium">{nameOf(band)}</span>
          <span class="text-sm tabular-nums opacity-70">
            {#if shown.length < band.characters.length}
              {shown.length} shown
            {:else if to}
              {known} of {size} known
            {:else}
              {known} known
            {/if}
          </span>
        </span>
        <ChevronDown
          class={[
            'row-span-2 size-4 opacity-60 transition-transform duration-150 motion-reduce:transition-none',
            isOpen && 'rotate-180',
          ]}
        />
        <KnownBar {known} {learning} total={size} />
      </button>
      {#if isOpen}
        <!-- Not a slide, which lays out all tiles again in each frame. What is far away is
          not drawn, so that all groups can be open; the height is that of 100 tiles. -->
        <div
          class="animate-rise-in pb-3 [contain-intrinsic-height:auto_49rem] [content-visibility:auto]"
        >
          <CharacterTiles characters={shown} {onSelect} />
        </div>
      {/if}
    </li>
  {/each}
</ul>
