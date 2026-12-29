<!-- What AI says about a word or name in this text. Empty if there is nothing. -->
<script lang="ts">
  import { pushWithQueryParams } from '@/lib/query-params'
  import type { Expression, Pattern } from '@/lib/reader/helped-text'
  import { isUsualMeaning, type WordHelp } from '@/lib/reader/text-help'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import GrammarNote from './GrammarNote.svelte'
  import { aiBadge } from './InfoCard.svelte'

  interface Props {
    class?: CustomElement['class']
    help?: WordHelp
    /** In the dictionary, which need not be repeated. */
    definitions?: string[]
    name?: { name: string; who: string }
    /** The grammar that the word is a part of. */
    patterns?: Pattern[]
    /** Idioms and other expressions that the word is a part of. */
    expressions?: Expression[]
  }
  let {
    class: className,
    help,
    definitions = [],
    name,
    patterns = [],
    expressions = [],
  }: Props = $props()

  const lines = $derived(
    [
      {
        title: 'Here',
        text:
          isUsualMeaning(help?.here, definitions) ||
          // an idiom that is one word is explained as such already
          expressions.some(({ word }) => word === help?.word)
            ? undefined
            : help?.here,
      },
      { title: 'Literally', text: help?.literal },
      { title: 'Used as', text: help?.frame },
    ].filter((line) => line.text),
  )
</script>

{#if name || patterns.length || expressions.length || lines.length || help?.versus}
  <div class={['flex flex-col gap-1 pb-2 text-sm', className]}>
    {#if name}
      <p>
        {@render aiBadge()}
        <span lang="zh">{name.name}</span>
        : {name.who}
      </p>
    {/if}
    {#each patterns as note}<GrammarNote {note} />{/each}
    {#each expressions as { word, meaning }}
      <p>
        {@render aiBadge()}
        <span class="text-base" lang="zh">{word}</span>
        : {meaning}
      </p>
    {/each}
    {#each lines as { title, text } (title)}
      <p>
        {@render aiBadge()}
        <span class="font-medium text-violet-200">{title}:</span>
        {text}
      </p>
    {/each}
    {#if help?.versus}
      {const { word, difference } = $derived(help.versus)}
      <!-- the dictionary may lack it, so it is searched -->
      <button
        type="button"
        class="min-h-11 text-left"
        onclick={() => pushWithQueryParams('/search', { q: word })}
      >
        {@render aiBadge()}
        <span class="font-medium text-violet-200">Not to confuse with</span>
        <span class="text-base text-primary-300" lang="zh">{word}</span>
        : {difference}
      </button>
    {/if}
  </div>
{/if}
