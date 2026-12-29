<!-- After an answer in the grammar practice: the right sentence with its pattern, and why. -->
<script lang="ts">
  import { entryOf } from '@/lib/grammar/catalogue'
  import { readWords } from '@/lib/grammar/grammar'
  import type { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
  import { grammarPoints } from '@/lib/grammar/points'
  import type { GrammarQuestion } from '@/lib/grammar/practice'
  import { openGrammarPoint } from '@/stores/grammar'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import Trash2 from '@lucide/svelte/icons/trash-2'
  import AnswerBox from './AnswerBox.svelte'
  import GrammarSentence from './GrammarSentence.svelte'
  import GrammarText from './GrammarText.svelte'
  import { aiBadge } from './InfoCard.svelte'
  import NewWords from './NewWords.svelte'

  interface Props {
    question: GrammarQuestion
    isRight: boolean
    words: GrammarWords
    /** Only for a sentence that AI wrote for the user. */
    onRemove?: () => void
  }
  let { question, isRight, words, onRemove }: Props = $props()

  const point = $derived(grammarPoints.get(question.id))
  const text = $derived(
    question.kind === 'pick' ? question.why : (point?.summary ?? ''),
  )
</script>

<AnswerBox {isRight} note={isRight ? undefined : 'This is right:'} class="pb-1">
  <GrammarSentence marked={question.marked} {words} />
  {#if onRemove}
    <div class="flex items-center justify-between gap-2">
      {@render aiBadge()}
      <button
        type="button"
        class="flex min-h-11 items-center gap-1.5 text-sm"
        title="It is not asked again, and this answer does not count"
        onclick={onRemove}
      >
        <Trash2 class="size-4 opacity-60" />
        Remove sentence
      </button>
    </div>
  {/if}
  <p><GrammarText {text} marked={point?.marked ?? {}} {words} /></p>
  <NewWords shown={readWords(question.marked)} {words} />
  <button
    type="button"
    class="flex min-h-11 w-full items-center text-left text-primary-300"
    onclick={() => (openGrammarPoint.value = question.id)}
  >
    <span class="min-w-0 flex-1">{entryOf(question.id)?.title}</span>
    <ChevronRight class="size-5 shrink-0 opacity-60" />
  </button>
</AnswerBox>
