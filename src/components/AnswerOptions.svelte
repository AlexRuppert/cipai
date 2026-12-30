<!-- The answers to choose from in a training, with what was right and wrong. -->
<script lang="ts">
  import { joinWords, type MarkedWord } from '@/lib/grammar/grammar'
  import { digitKey } from '@/lib/shortcuts'
  import AnswerOption from './AnswerOption.svelte'
  import GrammarPlain from './GrammarPlain.svelte'

  interface Props {
    options: MarkedWord[][]
    right: string
    /** Then the right one is shown. */
    isDone: boolean
    /** What was chosen by mistake. */
    wrong: readonly string[]
    /** Single words, two in a row; otherwise sentences. */
    areWords: boolean
    onChoose: (text: string) => void
  }
  let { options, right, isDone, wrong, areWords, onChoose }: Props = $props()
</script>

<div class={['grid w-full max-w-sm gap-3', areWords && 'grid-cols-2']}>
  {#each options as option, index}
    {const text = $derived(joinWords(option))}
    {const isRight = $derived(isDone && text === right)}
    {const isWrong = $derived(wrong.includes(text))}
    <AnswerOption
      class={[
        'min-h-16 py-2',
        areWords ? 'justify-center px-3' : 'pr-9 pl-3.5 text-left',
      ]}
      state={isRight ? 'right' : isWrong ? 'wrong' : null}
      label={text}
      key={digitKey(index)}
      isOver={isDone || isWrong}
      isDimmed={isDone}
      onclick={() => onChoose(text)}
    >
      <GrammarPlain words={option} />
    </AnswerOption>
  {/each}
</div>
