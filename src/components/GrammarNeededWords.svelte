<!-- The words that a grammar point needs, with a way to add those that are missing. -->
<script lang="ts">
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import { isBasicWord, type MarkedWord } from '@/lib/grammar/grammar'
  import type { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
  import { STATUS_MARKS, statusOf } from '@/lib/reader/reading'
  import type { ReaderDto } from '@/server/api/reader/reader.schema'
  import Check from '@lucide/svelte/icons/check'
  import Plus from '@lucide/svelte/icons/plus'
  import ActionButton from './ActionButton.svelte'
  import GrammarSection from './GrammarSection.svelte'
  import WordPopup from './WordPopup.svelte'

  interface Props {
    needed: MarkedWord[]
    words: GrammarWords
  }
  let { needed, words }: Props = $props()

  const missing = $derived(words.missing(needed))

  function statusNow(entry: ReaderDto.Word) {
    const status = statusOf(entry)
    if (status !== 'new') return status
    if (words.addedKeys.has(entry.key)) return 'learning'
    return isBasicWord(entry.charText) ? 'known' : 'new'
  }
</script>

{#snippet content({ text, pinyin }: MarkedWord, mark: string)}
  <span
    class={[
      'flex items-baseline gap-1.5 rounded-t-xs border-b-2 px-1.5 transition-colors duration-150 motion-reduce:transition-none',
      mark,
    ]}
  >
    <span class="text-xl" lang="zh">{text}</span>
    <span class="text-sm opacity-80">{convertPinyinToToneMarks(pinyin)}</span>
  </span>
{/snippet}

<GrammarSection name="words">
  {#snippet action()}
    {#if missing.length}
      <ActionButton
        isDisabled={words.isAdding}
        onclick={() => words.add(missing)}
      >
        <Plus class="size-4" />
        Add {missing.length} missing
      </ActionButton>
    {:else if words.hasAll(needed)}
      <p class="animate-rise-in flex items-center gap-1 text-sm opacity-70">
        <Check class="size-4" />
        You have them all
      </p>
    {/if}
  {/snippet}
  <div class="flex flex-wrap gap-x-1">
    {#each needed as word (word.text)}
      {const entry = $derived(words.entry(word))}
      {#if entry}
        <WordPopup
          phrase={entry}
          addedKeys={words.addedKeys}
          onAdded={(key) => words.addedKeys.add(key)}
          class="flex h-11 min-w-11 items-center justify-center"
        >
          {@render content(word, STATUS_MARKS[statusNow(entry)])}
        </WordPopup>
      {:else}
        <span class="flex h-11 min-w-11 items-center justify-center">
          {@render content(word, STATUS_MARKS.known)}
        </span>
      {/if}
    {/each}
  </div>
</GrammarSection>
