<!-- All words of a list in its order, with how well each is known. -->
<script lang="ts" module>
  import type { WordListDto } from '@/server/api/word-lists/word-lists.schema'
  import type { ReaderDto } from '@/server/api/reader/reader.schema'

  export interface ListRow {
    word: WordListDto.Output.Word
    /** What it means, if the dictionary has it and its reading is sure. */
    entry?: ReaderDto.Word
    /** The dictionary has several readings, and it is open which one is meant. */
    isOpen: boolean
    /** The name of the section that begins here. */
    heading?: string
  }
</script>

<script lang="ts">
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import { LEVEL_COLORS, LEVEL_NAMES } from '@/lib/flashcard/knowledge'
  import type { Selected } from '@/lib/selection'
  import SvelteVirtualList from '@humanspeak/svelte-virtual-list'
  import Check from '@lucide/svelte/icons/check'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import Trash2 from '@lucide/svelte/icons/trash-2'
  import SelectMark from './SelectMark.svelte'
  import WordLines from './WordLines.svelte'
  import WordPopup from './WordPopup.svelte'

  interface Props {
    rows: ListRow[]
    onAdded: (key: string) => void
    /** For a word without an entry: shows where it can be cleared up. */
    onClear: (row: ListRow) => void
    onRemove: (word: WordListDto.Output.Word) => void
    /** While words are being selected, a tap calls `onToggle` instead. */
    selected?: Selected | null
    onToggle: (id: number) => void
  }
  let { rows, onAdded, onClear, onRemove, selected, onToggle }: Props = $props()
</script>

<div class="min-h-0 flex-1">
  <SvelteVirtualList
    items={rows}
    itemKey={(row) => row.word.id}
    defaultEstimatedItemHeight={56}
    bufferSize={10}
  >
    {#snippet renderItem({ word, entry, isOpen, heading })}
      {#if heading}
        <h2 class="heading-band mt-3 mb-1">{heading}</h2>
      {/if}
      {#if selected}
        {const isOn = $derived(selected.has(word.id))}
        <button
          type="button"
          class={[
            'flex min-h-14 w-full items-center gap-3 rounded-lg px-3 transition-colors duration-150 motion-reduce:transition-none',
            isOn && 'bg-primary-500/25',
          ]}
          aria-pressed={isOn}
          onclick={() => onToggle(word.id)}
        >
          <SelectMark {isOn} />
          <WordLines word={entry ?? word} />
        </button>
      {:else}
        <div class="flex min-h-14 items-center gap-1 px-3">
          {#if entry}
            {const { level, isKnown } = $derived(entry)}
            <WordPopup
              phrase={entry}
              {onAdded}
              class="flex min-h-14 min-w-0 flex-1 items-center gap-2"
            >
              <WordLines word={entry} />
              {#if level !== null}
                <span
                  class={[
                    'size-2 shrink-0 rounded-full',
                    LEVEL_COLORS[level] || 'ring-1 ring-surface-500',
                  ]}
                  role="img"
                  aria-label={`In your library: ${LEVEL_NAMES[level]}`}
                  title={LEVEL_NAMES[level]}
                ></span>
              {:else if isKnown}
                <Check
                  class="size-4 shrink-0 opacity-60"
                  aria-label="Marked as known"
                />
              {/if}
            </WordPopup>
          {:else}
            <button
              type="button"
              class="flex min-h-14 min-w-0 flex-1 items-center gap-2 text-left"
              onclick={() => onClear({ word, isOpen })}
            >
              <span class="min-w-0 flex-1">
                <span class="text-xl wrap-anywhere" lang="zh">
                  {word.charText}
                </span>
                {#if word.pinyinText}
                  <span class="text-sm text-secondary-300">
                    {convertPinyinToToneMarks(word.pinyinText)}
                  </span>
                {/if}
                <span class="block text-sm opacity-60">
                  {isOpen ? 'Several readings' : 'Not in the dictionary'}
                </span>
              </span>
              <ChevronRight class="size-4 shrink-0 opacity-60" />
            </button>
          {/if}
          <button
            type="button"
            class="btn-icon -mr-3 size-11 shrink-0"
            aria-label={`Remove ${word.charText} from the list`}
            title="Remove from the list"
            onclick={() => onRemove(word)}
          >
            <Trash2 class="size-4 opacity-50" />
          </button>
        </div>
      {/if}
    {/snippet}
  </SvelteVirtualList>
</div>
