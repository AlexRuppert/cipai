<!-- What the partner says in a mission, or a line of its example dialogue. The translation is one tap away. -->
<script lang="ts">
  import type { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
  import GrammarSentence from './GrammarSentence.svelte'

  interface Props {
    line: { zh: string; en: string }
    words: GrammarWords
    /** On the side of the user. */
    isOwn?: boolean
  }
  let { line, words, isOwn = false }: Props = $props()

  let isTranslated = $state<boolean>(false)
</script>

<div
  class={[
    'animate-rise-in w-fit max-w-[92%] rounded-2xl py-1 pr-1 pl-3',
    isOwn
      ? 'justify-self-end rounded-br-sm bg-primary-500/20'
      : 'rounded-bl-sm bg-surface-500/15',
  ]}
>
  <GrammarSentence marked={line.zh} {words}>
    <button
      type="button"
      class={['min-h-11 text-left text-sm', !isTranslated && 'opacity-60']}
      aria-expanded={isTranslated}
      onclick={() => (isTranslated = !isTranslated)}
    >
      {isTranslated ? line.en : 'Translation'}
    </button>
  </GrammarSentence>
</div>
