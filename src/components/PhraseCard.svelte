<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { PhrasesGetResult } from '@/server/api/dictionary/phrases/phrases.schema'
  import Card from './Card.svelte'
  import {
    definitionsElement,
    exampleElement,
    posElement,
    wordDisplay,
    wordFooterElement,
  } from './InfoCard.svelte'
  import { LocalDictionaryApi } from '@/lib/api/dictionary'
  import { getKey } from '@/lib/dictionary/dictionary'
  import { FlashcardsApi } from '@/lib/api/flashcards'
  interface Props extends CustomElement {
    phrase: PhrasesGetResult
  }
  let {
    phrase,
    class: className,

    ...rest
  }: Props = $props()

  async function handleAddPhrasetoLibrary(phrase: PhrasesGetResult) {
    // Implement the logic to add the phrase to the library
    console.log(`Adding phrase: ${phrase.charText} to library`)
    console.log($state.snapshot(phrase))

    console.log(
      'Phrase exists:',
      await LocalDictionaryApi.phraseExists(
        getKey(phrase.charText, phrase.pinyinText),
      ),
    )

    const result = await FlashcardsApi.createFlashcard(phrase)
    console.log('Flashcard creation result:', result)
  }
</script>

{#snippet segmentChip(segment: PhrasesGetResult['segments'][number])}
  <button
    type="button"
    class="chip preset-tonal-brand hover:preset-tonal text-lg py-0 pointer-events-none"
  >
    {segment.charText}
  </button>
{/snippet}

{#snippet segmentCard(segment: PhrasesGetResult['segments'][number])}
  <div
    class="flex flex-col gap-1 rounded-lg border border-secondary-200/10 bg-secondary-900/20 grow basis-[min(16rem,100%)]"
  >
    {@render wordDisplay(segment.charText, segment.pinyinText, 'text-xl', () =>
      handleAddPhrasetoLibrary(phrase),
    )}
    {@render definitionsElement(segment.definitions, 'py-2!')}
    {@render posElement(segment.pos)}
  </div>
{/snippet}

{#snippet segmentList(segments: PhrasesGetResult['segments'])}
  <div class="flex flex-wrap gap-2 m-2">
    {#each segments as segment}
      {@render segmentCard(segment)}
    {/each}
  </div>
{/snippet}

<Card class={[' preset-tonal rounded-lg overflow-hidden', className]} border>
  <div class="flex flex-col" {...rest}>
    {@render wordDisplay(phrase.charText, phrase.pinyinText, 'text-4xl', () =>
      handleAddPhrasetoLibrary(phrase),
    )}
    <hr class="hr" />
    {#if phrase.segments.length > 0}
      <details class="disclosure group">
        <summary
          class="group-open:bg-primary-700/20 rounded-none! px-2! text-xl! cursor-pointer disclosure-summary flex flex-wrap gap-2"
        >
          {#each phrase.segments as segment}
            {@render segmentChip(segment)}
          {/each}
        </summary>

        {@render segmentList(phrase.segments)}
      </details>
    {/if}
    <hr class="hr" />
    {@render definitionsElement(phrase.definitions)}
    {#if phrase.example}
      <hr class="hr" />
      {@render exampleElement({
        charText: phrase.example?.charText ?? '',
        pinyinText: phrase.example?.pinyinText ?? '',
        translation: phrase.example?.translation ?? '',
      })}
    {/if}
    <hr class="hr" />
  </div>
  {@render wordFooterElement(phrase)}
</Card>
