<!-- A word of the dictionary in a list. A tap opens its entry, the plus adds it at once. -->
<script lang="ts">
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
  import { mainFirst } from '@/lib/dictionary/meanings'
  import { withCorrection } from '@/stores/corrections'
  import { withExplanation } from '@/stores/explanations'
  import Check from '@lucide/svelte/icons/check'
  import Plus from '@lucide/svelte/icons/plus'
  import type { Snippet } from 'svelte'
  import WordPopup from './WordPopup.svelte'

  interface Props {
    word: PhraseDto.Output.Get
    /** Why it is shown. */
    reason?: string
    addedKeys?: ReadonlySet<string>
    isDisabled?: boolean
    onAdd: () => void
    /** Added from its entry, where tags can be chosen. */
    onAdded: (key: string) => void
    /** What else can be done, after the plus. */
    menu?: Snippet
  }
  let {
    word,
    reason,
    addedKeys,
    isDisabled = false,
    onAdd,
    onAdded,
    menu,
  }: Props = $props()
</script>

<li class="flex items-center">
  <WordPopup
    phrase={word}
    {addedKeys}
    {onAdded}
    class="min-h-11 min-w-0 flex-1 py-1 text-left"
  >
    <span class="flex items-baseline gap-2">
      <span class="shrink-0 text-lg" lang="zh">{word.charText}</span>
      <span class="shrink-0 text-sm text-secondary-300">
        {convertPinyinToToneMarks(word.pinyinText)}
      </span>
      <span class="min-w-0 truncate text-sm opacity-70">
        {mainFirst(withExplanation(withCorrection(word))).join(' / ')}
      </span>
    </span>
    {#if reason}
      <span class="block text-xs opacity-60">{reason}</span>
    {/if}
  </WordPopup>
  {#if addedKeys?.has(word.key)}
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
      disabled={isDisabled}
      onclick={onAdd}
    >
      <Plus class="size-5" />
    </button>
  {/if}
  {@render menu?.()}
</li>
