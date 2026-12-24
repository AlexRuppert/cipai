<!-- The user's words with a character, and a few frequent others to add. -->
<script lang="ts">
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { SuggestionsApi } from '@/lib/api/suggestions'
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
  import { withCorrection } from '@/stores/corrections'
  import { Check, Plus } from '@lucide/svelte'
  import { SvelteSet } from 'svelte/reactivity'
  import WordPopup from './WordPopup.svelte'

  interface Props {
    char: string
    pinyin: string
  }
  let { char, pinyin }: Props = $props()

  const addedKeys = new SvelteSet<string>()
  let isAdding = $state<boolean>(false)

  async function add({ id, key }: PhraseDto.Output.Get) {
    if (isAdding) return
    isAdding = true
    const count = await FlashcardsApi.createMany([id])
    isAdding = false
    if (count !== null) addedKeys.add(key)
  }
</script>

<svelte:boundary>
  {const words = $derived(await SuggestionsApi.wordsWith(char, pinyin))}
  {#if words?.own.length || words?.others.length}
    <div class="animate-rise-in border-t border-surface-300-700 p-2 text-sm">
      {#if words.own.length}
        <h3 class="opacity-60">You know {char} from</h3>
        <div class="flex flex-wrap items-center gap-x-1">
          {#each words.own as word (word.id)}
            <WordPopup
              phrase={word}
              {addedKeys}
              onAdded={(key) => addedKeys.add(key)}
              class="flex h-11 min-w-11 max-w-full items-center justify-center"
            >
              <span class="chip preset-tonal-primary block truncate text-lg">
                {word.charText}
              </span>
            </WordPopup>
          {/each}
          {#if words.ownTotal > words.own.length}
            <span class="px-1 opacity-60">
              and {words.ownTotal - words.own.length} more
            </span>
          {/if}
        </div>
      {/if}
      {#if words.others.length}
        <h3 class={['opacity-60', words.own.length && 'mt-1']}>
          {words.own.length ? 'More' : 'Common'} words with {char}
        </h3>
        <ul>
          {#each words.others as word (word.id)}
            {const isAdded = $derived(addedKeys.has(word.key))}
            <li class="flex items-center">
              <WordPopup
                phrase={word}
                {addedKeys}
                onAdded={(key) => addedKeys.add(key)}
                class="flex h-11 min-w-0 flex-1 items-center gap-2 text-left"
              >
                <span class="shrink-0 text-lg">{word.charText}</span>
                <span class="shrink-0 text-secondary-300">
                  {convertPinyinToToneMarks(word.pinyinText)}
                </span>
                <span class="min-w-0 truncate opacity-70">
                  {withCorrection(word).definitions?.join(' / ')}
                </span>
              </WordPopup>
              {#if isAdded}
                <span
                  class="flex size-11 shrink-0 items-center justify-center text-success-500"
                  role="img"
                  aria-label="In your library"
                >
                  <Check class="animate-pop-in size-5" />
                </span>
              {:else}
                <button
                  type="button"
                  class="btn-icon size-11 shrink-0"
                  aria-label={`Add ${word.charText} to your library`}
                  title="Add to your library"
                  disabled={isAdding}
                  onclick={() => add(word)}
                >
                  <Plus class="size-5" />
                </button>
              {/if}
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {/if}
  {#snippet pending()}
    <!-- about as high as the words, so that the card moves little -->
    <div class="h-40" aria-busy="true"></div>
  {/snippet}
  {#snippet failed()}{/snippet}
</svelte:boundary>
