<!-- The text with its words as buttons. What is known has no mark, so that it reads well. -->
<script lang="ts">
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import { LEVEL_NAMES } from '@/lib/flashcard/knowledge'
  import { arrangeLines, statusOf, type LinePart } from '@/lib/reader/reading'
  import type { PinyinMode } from '@/lib/reader/saved-text'
  import type { TextToken } from '@/lib/reader/split-text'
  import type { ReaderDto } from '@/server/api/reader/reader.schema'

  interface Props {
    tokens: TextToken[]
    /** The word of each token, in the same order. */
    words: (ReaderDto.Word | undefined)[]
    pinyin: PinyinMode
    /** Index of the token whose details are open. */
    selected: number | null
    onSelect: (index: number) => void
    /** Draws a long text in one step, which a saved scroll position needs. */
    isAtOnce: boolean
  }
  let { tokens, words, pinyin, selected, onSelect, isAtOnce }: Props = $props()

  const lines = $derived(arrangeLines(tokens))

  const LINES_PER_STEP = 20
  // svelte-ignore state_referenced_locally -- only how it starts
  let lineCount = $state<number>(isAtOnce ? Infinity : LINES_PER_STEP)
  /** The first lines appear at once, the others in small steps that do not block taps. */
  $effect(() => {
    if (lineCount >= lines.length) return
    const frame = requestAnimationFrame(() => (lineCount += LINES_PER_STEP))
    return () => cancelAnimationFrame(frame)
  })

  const MARKS = {
    known: '',
    learning: 'border-amber-400',
    new: 'border-dashed border-sky-400 text-sky-200',
  }

  const NOT_REVIEWED = 'border-surface-400'

  function describe(index: number) {
    const word = words[index]
    if (!word) return { mark: '', state: '', pinyinText: '' }
    const status = statusOf(word)
    const isShown =
      pinyin === 'all' || (pinyin === 'unknown' && status !== 'known')
    return {
      mark:
        word.level === 0 && status === 'learning'
          ? NOT_REVIEWED
          : MARKS[status],
      state:
        word.level === null
          ? status === 'new' && 'not in your library'
          : LEVEL_NAMES[word.level],
      pinyinText: isShown ? convertPinyinToToneMarks(word.pinyinText) : '',
    }
  }
</script>

{#snippet word(index: number, { before, text, after }: LinePart)}
  {const { mark, state, pinyinText } = $derived(describe(index))}
  <span class="whitespace-nowrap">
    {before}<button
      type="button"
      class={[
        'rounded-xs border-b-2 px-px',
        mark || 'border-transparent',
        selected === index && 'bg-primary-500/40',
      ]}
      data-token={index}
      aria-pressed={selected === index}
      title={state || undefined}
      onclick={() => onSelect(index)}
    >
      {#if pinyinText}<ruby>
          {text}<rt class="text-xs font-light text-surface-300">
            {pinyinText}
          </rt>
        </ruby>{:else}{text}{/if}
    </button>{after}
  </span>
{/snippet}

<div
  lang="zh"
  class={[
    'text-2xl wrap-anywhere',
    pinyin === 'none' ? 'leading-11' : 'leading-14',
  ]}
>
  {#each lines.slice(0, lineCount) as line}
    <p class="min-h-6">
      {#each line as part}{#if part.index === undefined}<span
            class="whitespace-pre-wrap opacity-70"
          >
            {part.text}
          </span>{:else}{@render word(part.index, part)}{/if}{/each}
    </p>
  {/each}
</div>
