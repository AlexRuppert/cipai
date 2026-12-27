<!-- A word with pinyin and tone colors, as in the reader. A tap opens its entry, if it has one. -->
<script lang="ts">
  import { tokenizeChinese } from '@/lib/dictionary/pinyin'
  import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
  import CharacterDisplay from './CharacterDisplay.svelte'
  import WordPopup from './WordPopup.svelte'

  interface Props {
    text: string
    pinyin: string
    entry?: PhraseDto.Output.Get
    addedKeys?: ReadonlySet<string>
    onAdded?: (key: string) => void
    /** Inside an English text. */
    isSmall?: boolean
    hasPinyin?: boolean
    hasTones?: boolean
  }
  let {
    text,
    pinyin,
    entry,
    addedKeys,
    onAdded,
    isSmall = false,
    hasPinyin = true,
    hasTones = true,
  }: Props = $props()

  const characterList = $derived(tokenizeChinese(text, pinyin))
  const look = $derived([
    'relative inline-flex items-start gap-px leading-none',
    isSmall ? 'text-[0.8rem]' : 'text-[1rem]',
  ])
</script>

{#snippet characters()}
  {#each characterList as { char, pinyin: syllable }}
    <CharacterDisplay
      {char}
      pinyin={syllable}
      viewOptions={{
        showColor: hasTones,
        showPinyin: hasPinyin,
        isPinyinSmall: true,
      }}
    />
  {/each}
{/snippet}

{#if entry}
  <!-- the space around it can be tapped too -->
  <WordPopup
    phrase={entry}
    {addedKeys}
    {onAdded}
    class={[look, 'after:absolute after:-inset-x-0.5 after:-inset-y-1']}
    aria-label={text}
  >
    {@render characters()}
  </WordPopup>
{:else}
  <span class={look}>{@render characters()}</span>
{/if}
