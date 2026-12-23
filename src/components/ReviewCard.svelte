<script lang="ts">
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import type { ReviewItem } from '@/lib/flashcard/review'
  import { hasChineseVoice, readAloud } from '@/lib/speech/tts'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import { userSettings } from '@/stores/user-settings'
  import { AudioLines } from '@lucide/svelte'
  import type { Snippet } from 'svelte'
  import Card from './Card.svelte'
  import { definitionsElement } from './InfoCard.svelte'
  import ReadButton from './ReadButton.svelte'
  import TextDisplay from './TextDisplay.svelte'

  interface Props extends CustomElement {
    item: ReviewItem
    /** Shown at the bottom of the card. */
    footer?: Snippet
    isRevealed?: boolean
  }

  let {
    item,
    isRevealed = false,
    footer,
    class: className,
    ...rest
  }: Props = $props()

  let phrase = $derived(item.flashcard.phrase)
  let hasVoice = $state<boolean>(true)
  hasChineseVoice().then((result) => (hasVoice = result))
</script>

{#snippet hanzi()}
  <TextDisplay
    class={[
      'text-4xl cursor-pointer grow',
      phrase.charText.length <= 5 && 'flex place-content-center',
    ]}
    charText={phrase.charText}
    pinyinText={phrase.pinyinText}
    characterViewOptions={{
      showColor: isRevealed,
      showPinyin: isRevealed,
    }}
  />
{/snippet}

{#snippet pinyin()}
  <p class="text-3xl text-center font-light">
    {convertPinyinToToneMarks(phrase.pinyinText)}
  </p>
{/snippet}

{#snippet audio()}
  <button
    type="button"
    class="btn preset-tonal-secondary rounded-full size-24 mx-auto flex"
    aria-label="Play audio"
    onclick={() => readAloud(phrase.charText, phrase.pinyinText)}
  >
    <AudioLines class="size-12" />
  </button>
{/snippet}

<Card
  class={[
    'rounded-lg overflow-hidden max-w-sm place-self-center w-full',
    className,
  ]}
  border
  {...rest}
>
  <div class="p-4 relative">
    {#if item.skill === 'Speak'}
      {@render definitionsElement(
        phrase.definitions,
        'py-2! text-xl leading-6',
      )}
    {:else if item.skill === 'Read' || isRevealed}
      {@render hanzi()}
    {:else if userSettings.value.listenWithPinyin || !hasVoice}
      {@render pinyin()}
    {:else}
      {@render audio()}
    {/if}

    {#if isRevealed}
      <ReadButton
        class="absolute right-0 top-0 size-10 text-secondary-200"
        charText={phrase.charText}
        pinyinText={phrase.pinyinText}
      />

      <hr class="hr py-2 mt-4 -mx-4 w-[calc(100%+2rem)]" />
      {#if item.skill === 'Speak'}
        {@render hanzi()}
      {:else}
        {@render definitionsElement(phrase.definitions, 'py-2!')}
      {/if}
    {/if}
  </div>
  <div class="flex justify-center pb-2 empty:hidden">
    {@render footer?.()}
  </div>
</Card>
