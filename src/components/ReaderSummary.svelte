<!-- Above a text: how much of it the user knows, and what the marks mean. -->
<script lang="ts">
  import { aiBadge } from '@/components/InfoCard.svelte'
  import CardIcon from '@/components/CardIcon.svelte'
  import KnownBar from '@/components/KnownBar.svelte'
  import PrepareText from '@/components/PrepareText.svelte'
  import Mark from '@/components/ReaderMark.svelte'
  import { findOtherReadings } from '@/lib/characters/other-readings'
  import type { LoadedText } from '@/lib/reader/loaded-text.svelte'
  import { READER_MARKS, type ReaderMark } from '@/lib/reader/marks'
  import {
    describeText,
    MAX_TEXT_LENGTH,
    measureText,
    statusOf,
    STATUS_MARKS,
  } from '@/lib/reader/reading'
  import BookmarkPlus from '@lucide/svelte/icons/bookmark-plus'
  import { knownCharacters } from '@/stores/known-characters'
  import { savedText } from '@/stores/reader'

  interface Props {
    loaded: LoadedText
    isSaving: boolean
    onSave: () => void
  }
  let { loaded, isSaving, onSave }: Props = $props()

  const counts = $derived(loaded.counts)
  const isCut = $derived(savedText.value.text.trim().length > MAX_TEXT_LENGTH)
  const amounts = $derived(measureText(counts))
  const hasOtherReadings = $derived(
    counts.some(
      ({ word }) =>
        statusOf(word) !== 'known' &&
        findOtherReadings(word, knownCharacters.value).length > 0,
    ),
  )
  /** Those that the text has. */
  const marks = $derived.by(() => {
    const found = new Set([...loaded.marks.values()].flat())
    if (savedText.value.levels && hasOtherReadings) found.add('reading')
    return (Object.keys(READER_MARKS) as ReaderMark[]).filter((mark) =>
      found.has(mark),
    )
  })
  let isLegendOpen = $state<boolean>(false)
</script>

<div class="flex flex-col gap-2 pb-4">
  <h1 class="flex items-center gap-1.5 text-lg font-medium">
    {#if savedText.value.origin === 'ai'}{@render aiBadge()}{/if}
    {describeText(amounts)}
  </h1>
  {#if amounts.total}
    <KnownBar {...amounts} />
    <div class="flex items-center gap-x-2 text-sm whitespace-nowrap">
      <!-- the same height as the others, which have a line below -->
      <span class="border-b-2 border-transparent">
        {amounts.distinct.known} known
      </span>
      <span
        class={[
          'rounded-t-xs border-b-2 px-1',
          STATUS_MARKS[savedText.value.levels ? 'learning' : 'known'],
        ]}
      >
        {amounts.distinct.learning} learning
      </span>
      <span
        class={[
          'rounded-t-xs border-b-2 px-1',
          STATUS_MARKS[savedText.value.levels ? 'new' : 'known'],
        ]}
      >
        {amounts.distinct.new} new
      </span>
      {#if marks.length}
        <!-- the area to tap is larger than the line -->
        <button
          type="button"
          class="-my-2 ml-auto flex h-11 min-w-11 items-center justify-end gap-1.5"
          aria-label="What the marks mean"
          title="What the marks mean"
          aria-expanded={isLegendOpen}
          onclick={() => (isLegendOpen = !isLegendOpen)}
        >
          {#each marks as mark}<Mark {mark} />{/each}
          <CardIcon
            name="chevron-down"
            class={[
              'size-4 opacity-60 transition-transform duration-150 motion-reduce:transition-none',
              isLegendOpen && 'rotate-180',
            ]}
          />
        </button>
      {/if}
    </div>
    {#if isLegendOpen && marks.length}
      <ul class="animate-rise-in flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {#each marks as mark (mark)}
          <li class="flex items-center gap-1.5">
            <Mark {mark} />
            {READER_MARKS[mark].label}
          </li>
        {/each}
      </ul>
    {/if}
  {/if}
  {#if savedText.value.id === null}
    <button
      type="button"
      class="btn preset-tonal h-11 self-start px-3"
      disabled={isSaving}
      onclick={onSave}
    >
      <BookmarkPlus class="size-4" />
      Save this text
    </button>
  {/if}
  <PrepareText {loaded} />
  {#if isCut}
    <p class="text-sm text-amber-300">
      This is only the beginning, because the text is longer than
      {MAX_TEXT_LENGTH.toLocaleString('en')} characters.
    </p>
  {/if}
</div>
