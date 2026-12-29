<!-- The text with its words as buttons. What is known has no mark, so that it reads well. -->
<script lang="ts">
  import { findOtherReadings } from '@/lib/characters/other-readings'
  import type { CharacterViewOptions } from '@/lib/dictionary/character'
  import { tokenizeChinese } from '@/lib/dictionary/pinyin'
  import { LEVEL_NAMES } from '@/lib/flashcard/knowledge'
  import {
    arrangeLines,
    nextLines,
    statusOf,
    STATUS_MARKS,
    type LinePart,
  } from '@/lib/reader/reading'
  import { PATTERN_MARKS } from '@/lib/grammar/marked-places'
  import { nearEnd } from '@/lib/near-end'
  import type { SavedText } from '@/lib/reader/saved-text'
  import type { TextToken } from '@/lib/reader/split-text'
  import type { ReaderDto } from '@/server/api/reader/reader.schema'
  import { knownCharacters } from '@/stores/known-characters'
  import CharacterDisplay from './CharacterDisplay.svelte'

  interface Props {
    tokens: TextToken[]
    /** The word of each token, in the same order. */
    words: (ReaderDto.Word | undefined)[]
    display: Pick<SavedText, 'pinyin' | 'tones' | 'levels'>
    /** Index of the token whose details are open. */
    selected: number | null
    onSelect: (index: number) => void
    /** Tokens that belong to a grammar pattern. */
    marks: ReadonlyMap<number, keyof typeof PATTERN_MARKS>
    /** The first and last token that is read aloud right now. */
    spoken?: [number, number]
    /** What the text scrolls in. */
    scroller: HTMLElement | undefined
  }
  let {
    tokens,
    words,
    display,
    selected,
    onSelect,
    marks,
    spoken,
    scroller,
  }: Props = $props()

  const lines = $derived(arrangeLines(tokens))

  const PARTS_PER_STEP = 100
  // svelte-ignore state_referenced_locally -- only how it starts
  let lineCount = $state<number>(nextLines(lines, 0, PARTS_PER_STEP))

  /** Draws the next lines. Returns whether there were any. */
  export function drawMore(): boolean {
    if (lineCount >= lines.length) return false
    lineCount = nextLines(lines, lineCount, PARTS_PER_STEP)
    return true
  }

  const isSpoken = (index: number) =>
    !!spoken && index >= spoken[0] && index <= spoken[1]

  function describe(index: number) {
    const word = words[index]
    // a name has no entry, but its pinyin may be known
    const pinyinText = word?.pinyinText ?? tokens[index]?.pinyinText ?? ''
    const status = word && statusOf(word)
    const viewOptions: CharacterViewOptions = {
      showColor: display.tones,
      showPinyin:
        !!pinyinText &&
        (display.pinyin === 'all' ||
          (display.pinyin === 'unknown' && !!word && status !== 'known')),
      isPinyinSmall: true,
    }
    if (!word || !status)
      return {
        mark: STATUS_MARKS.known,
        state: '',
        pinyinText,
        viewOptions,
        dots: [],
      }
    const others =
      display.levels && status !== 'known'
        ? findOtherReadings(word, knownCharacters.value)
        : []
    return {
      mark: STATUS_MARKS[display.levels ? status : 'known'],
      state:
        word.level === null
          ? status === 'new' && 'not in your library'
          : LEVEL_NAMES[word.level],
      pinyinText,
      viewOptions,
      /** By place, because the text may have the traditional characters. */
      dots: others.length
        ? tokenizeChinese(word.charText, word.pinyinText).map((token) =>
            others.some(
              ({ char, here }) => char === token.char && here === token.pinyin,
            ),
          )
        : [],
    }
  }
</script>

{#snippet word(index: number, { before, text, after }: LinePart)}
  {const { mark, state, pinyinText, viewOptions, dots } = $derived(
    describe(index),
  )}
  {const pattern = $derived(marks.get(index))}
  <span class="whitespace-nowrap">
    {before}<button
      type="button"
      class={[
        // the space below is larger than the one to the line, so that both belong together
        'relative mx-px mb-3.5 inline-flex items-start gap-px rounded-t-xs border-b-2 text-[1rem] leading-none transition-colors duration-150 motion-reduce:transition-none',
        // the space below can be tapped too
        'after:absolute after:inset-x-0 after:top-0 after:-bottom-3.5',
        mark,
        pattern && ['-outline-offset-1', PATTERN_MARKS[pattern]],
        isSpoken(index) && 'bg-primary-500/30!',
        selected === index && 'bg-primary-500/40!',
      ]}
      data-token={index}
      aria-label={text}
      aria-pressed={selected === index}
      title={[state, pattern && 'grammar'].filter(Boolean).join(', ') ||
        undefined}
      onclick={() => onSelect(index)}
    >
      {#each tokenizeChinese(text, pinyinText) as { char, pinyin }, place}
        <span class="relative inline-flex">
          <CharacterDisplay {char} {pinyin} {viewOptions} />
          {#if dots[place]}
            <span
              class="absolute -top-1 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-violet-300"
              role="img"
              aria-label="known with another reading"
            ></span>
          {/if}
        </span>
      {/each}
    </button>{after}
  </span>
{/snippet}

<!-- the same size as CharacterDisplay, which enlarges the text of the button -->
<div lang="zh" class="leading-tight wrap-anywhere">
  {#each lines.slice(0, lineCount) as line}
    <!-- more space between paragraphs than between the lines of one -->
    <div class="min-h-6 text-[1.5rem] not-first:mt-3">
      {#each line as part}{#if part.index === undefined}<span
            class="whitespace-pre-wrap opacity-70"
          >
            {part.text}
          </span>{:else}{@render word(part.index, part)}{/if}{/each}
    </div>
  {/each}
  <!-- a long text takes seconds to draw, so only what is nearly in view is drawn -->
  {#if lineCount < lines.length}
    {#key lineCount}<div {@attach nearEnd(scroller, drawMore)}></div>{/key}
  {/if}
</div>
