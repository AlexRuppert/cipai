<!-- Puts the parts of a pattern in order. Some do not belong. Created anew for each question. -->
<script lang="ts">
  import { entryOf } from '@/lib/grammar/catalogue'
  import type { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
  import { isRightOrder, type OrderQuestion } from '@/lib/grammar/practice'
  import GrammarAnswer from './GrammarAnswer.svelte'
  import GrammarPattern from './GrammarPattern.svelte'
  import TileOrder from './TileOrder.svelte'

  interface Props {
    question: OrderQuestion
    words: GrammarWords
    nextLabel: string
    onAnswer: (isRight: boolean) => void
    onNext: () => void
    /** Only for a sentence that AI wrote for the user. */
    onRemove?: () => void
  }
  let { question, words, nextLabel, onAnswer, onNext, onRemove }: Props =
    $props()
</script>

<TileOrder
  label="Put the parts in order"
  groups={question.groups}
  tiles={question.tiles}
  isRightOrder={(placed) => isRightOrder(question, placed)}
  {nextLabel}
  {onAnswer}
  {onNext}
>
  {#snippet children(isRight)}
    <div>
      <p class="heading">Put the parts in order</p>
      <p class="text-sm">Two of them do not belong. Tap or drag.</p>
      <p class="text-sm">
        <GrammarPattern
          pattern={entryOf(question.id)?.pattern ?? ''}
          isHidden={isRight === null}
        />
      </p>
    </div>
    <p class="text-lg">{question.en}</p>
  {/snippet}
  {#snippet answer(isRight)}
    <GrammarAnswer {question} {isRight} {words} {onRemove} />
  {/snippet}
</TileOrder>
