<!-- Above a text: how much of it the user knows, and what the marks mean. -->
<script lang="ts">
  import { aiBadge } from '@/components/InfoCard.svelte'
  import KnownBar from '@/components/KnownBar.svelte'
  import PrepareText from '@/components/PrepareText.svelte'
  import { findOtherReadings } from '@/lib/characters/other-readings'
  import type { LoadedText } from '@/lib/reader/loaded-text.svelte'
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
</script>

<div class="flex flex-col gap-2 pb-4">
  <h1 class="flex items-center gap-1.5 text-lg font-medium">
    {#if savedText.value.origin === 'ai'}{@render aiBadge()}{/if}
    {describeText(amounts)}
  </h1>
  {#if amounts.total}
    <KnownBar {...amounts} />
    <p class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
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
      {#if savedText.value.levels && hasOtherReadings}
        <span class="flex items-center gap-1.5">
          <span class="size-1.5 rounded-full bg-violet-300"></span>
          known with another reading
        </span>
      {/if}
    </p>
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
