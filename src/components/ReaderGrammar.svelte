<!-- The grammar of a text that the user does not know yet: opens each point, or changes its state. -->
<script lang="ts">
  import { entryOf, isWritten } from '@/lib/grammar/catalogue'
  import type { LoadedText } from '@/lib/reader/loaded-text.svelte'
  import { openGrammarPoint } from '@/stores/grammar'
  import { SvelteSet } from 'svelte/reactivity'
  import GrammarNote from './GrammarNote.svelte'
  import GrammarRow from './GrammarRow.svelte'

  interface Props {
    loaded: LoadedText
  }
  let { loaded }: Props = $props()

  /** They stay, so that a tap on the wrong button can be taken back. */
  const changed = new SvelteSet<string>()
  const patterns = $derived(
    loaded.grammar.filter(
      ({ key, point }) => changed.has(key) || !loaded.isPointKnown(point),
    ),
  )
</script>

{#if patterns.length}
  <h2 class="heading-band">Grammar</h2>
  <ul>
    {#each patterns as note (note.key)}
      {const entry = $derived(note.point ? entryOf(note.point) : undefined)}
      {#if entry && isWritten(entry.id)}
        <GrammarRow
          {entry}
          missing={0}
          onOpen={() => (openGrammarPoint.value = entry.id)}
          onChanged={() => changed.add(note.key)}
        />
      {:else}
        <li class="px-3.5 py-2 text-sm"><GrammarNote {note} /></li>
      {/if}
    {/each}
  </ul>
{/if}
