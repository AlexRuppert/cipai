<!-- Details of the piece of text that was tapped. The text stays usable above it. -->
<script lang="ts">
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import { LEVEL_NAMES } from '@/lib/flashcard/knowledge'
  import { pushWithQueryParams } from '@/lib/query-params'
  import { statusOf } from '@/lib/reader/reading'
  import type { SentencePiece } from '@/lib/reader/sentence-parts'
  import type { ReaderDto } from '@/server/api/reader/reader.schema'
  import Check from '@lucide/svelte/icons/check'
  import Search from '@lucide/svelte/icons/search'
  import X from '@lucide/svelte/icons/x'
  import FilterChip from './FilterChip.svelte'
  import OtherReadings from './OtherReadings.svelte'
  import PhraseCard from './PhraseCard.svelte'
  import ReaderSentence from './ReaderSentence.svelte'
  import WordInText from './WordInText.svelte'
  import type { LoadedText } from '@/lib/reader/loaded-text.svelte'
  import TextDisplay from './TextDisplay.svelte'

  interface Props {
    /** As it is written in the text. */
    text: string
    /** Missing for a name or characters that are not in the dictionary. */
    word?: ReaderDto.Word
    /** How a name is read; empty if unknown. */
    pinyinText?: string
    readings: ReaderDto.Word[]
    /** The sentence around it. */
    sentence: string
    /** Its words, as the text shows them. */
    pieces: SentencePiece<ReaderDto.Word>[]
    /** What AI says about it. */
    help: ReturnType<LoadedText['helpAt']>
    textId: number | null
    /** Of the whole text. */
    words: ReaderDto.Word[]
    addedKeys: ReadonlySet<string>
    onAdded: (key: string) => void
    onReading: (word: ReaderDto.Word) => void
    onKnown: (word: ReaderDto.Word, isKnown: boolean) => void
    onClose: () => void
  }
  let {
    text,
    word,
    pinyinText = '',
    readings,
    sentence,
    pieces,
    help,
    textId,
    words,
    addedKeys,
    onAdded,
    onReading,
    onKnown,
    onClose,
  }: Props = $props()

  /** A word marked before that also added it to the library can still be added. */
  const isAddedAsKnown = $derived(!!word?.isKnown && word.level !== null)

  function describe(shown: ReaderDto.Word) {
    if (isAddedAsKnown) return 'In your library as known'
    if (shown.level === 0) return 'In your library, not reviewed yet'
    if (shown.level !== null)
      return `In your library: ${LEVEL_NAMES[shown.level]}`
    return shown.isKnown ? 'You know this word' : 'Not in your library'
  }
</script>

<section
  class="animate-rise-in flex max-h-[55%] shrink-0 flex-col border-t border-surface-300-700"
  aria-label={`Details of ${text}`}
>
  <div class="flex items-center gap-1 pl-3">
    <p class="min-w-0 flex-1 text-sm opacity-70" aria-live="polite">
      {#if word}
        {describe(word)}
      {:else if pinyinText || help.name}
        Probably a name
      {:else}
        Not in the dictionary
      {/if}
    </p>
    {#if word && (word.isKnown || statusOf(word) === 'new')}
      <FilterChip
        isOn={isAddedAsKnown}
        onclick={() => onKnown(word, !isAddedAsKnown)}
      >
        <Check class="size-4" />
        I know it
      </FilterChip>
    {/if}
    <button
      type="button"
      class="btn-icon size-11 shrink-0"
      aria-label="Close"
      title="Close"
      onclick={onClose}
    >
      <X class="size-5" />
    </button>
  </div>

  <div class="min-h-0 overflow-y-auto pb-2">
    <!-- an answer is folded again for the next word -->
    {#key `${text} ${sentence}`}
      <ReaderSentence
        {sentence}
        {pieces}
        {textId}
        {words}
        {addedKeys}
        {onAdded}
      />
    {/key}
    <WordInText
      help={help.word}
      definitions={word?.definitions}
      name={help.name}
      patterns={help.patterns}
      class="px-3 pt-2"
    />
    {#if word}
      {#if readings.length > 1}
        <div
          class="flex flex-wrap gap-x-1 px-3"
          role="group"
          aria-label="Reading in this text"
        >
          {#each readings as reading (reading.id)}
            <FilterChip
              isOn={reading.id === word.id}
              onclick={() => onReading(reading)}
            >
              {convertPinyinToToneMarks(reading.pinyinText)}
            </FilterChip>
          {/each}
        </div>
      {/if}
      {#if statusOf(word) !== 'known'}
        <OtherReadings {word} class="px-3 pb-2" />
      {/if}
      <!-- another word starts with its parts closed -->
      {#key word.id}
        <PhraseCard phrase={word} {addedKeys} {onAdded} />
      {/key}
    {:else}
      <div class="flex items-center justify-between gap-2 px-3">
        <TextDisplay
          charText={text}
          {pinyinText}
          characterViewOptions={{ showColor: true, showPinyin: true }}
        />
        <button
          type="button"
          class="btn preset-tonal h-11"
          onclick={() => pushWithQueryParams('/search', { q: text })}
        >
          <Search class="size-4" />
          Search
        </button>
      </div>
    {/if}
  </div>
</section>
