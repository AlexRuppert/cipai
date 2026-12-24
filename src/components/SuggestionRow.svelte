<!-- A suggested word with its reason and what to do about it. -->
<script lang="ts">
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import { describeReason } from '@/lib/suggestions/suggest'
  import type { SuggestionsDto } from '@/server/api/suggestions/suggestions.schema'
  import { withCorrection } from '@/stores/corrections'
  import { Check, Plus } from '@lucide/svelte'
  import FilterChip from './FilterChip.svelte'
  import WordPopup from './WordPopup.svelte'

  interface Props {
    word: SuggestionsDto.Word
    onAdd: () => void
    /** Added from its card, where tags can be chosen. */
    onAdded: () => void
    onKnown: () => void
    onSkip: () => void
  }
  let { word, onAdd, onAdded, onKnown, onSkip }: Props = $props()
</script>

<li class="animate-rise-in border-t border-surface-500/20 px-3 pt-1">
  <WordPopup phrase={word} {onAdded} class="block min-h-11 w-full text-left">
    <span class="flex items-baseline gap-2">
      <span class="shrink-0 text-xl" lang="zh">{word.charText}</span>
      <span class="shrink-0 text-sm text-secondary-300">
        {convertPinyinToToneMarks(word.pinyinText)}
      </span>
      <span class="min-w-0 truncate text-sm opacity-70">
        {withCorrection(word).definitions?.join(' / ')}
      </span>
    </span>
    <span class="block text-sm opacity-60">{describeReason(word)}</span>
  </WordPopup>
  <div class="flex gap-2">
    <FilterChip label={`Add ${word.charText}`} onclick={onAdd}>
      <Plus class="size-4" />
      Add
    </FilterChip>
    <FilterChip label={`I know ${word.charText}`} onclick={onKnown}>
      <Check class="size-4" />
      I know it
    </FilterChip>
    <FilterChip label={`Not now: ${word.charText}`} onclick={onSkip}>
      Not now
    </FilterChip>
  </div>
</li>
