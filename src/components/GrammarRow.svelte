<!-- A grammar point in the list: opens it, or changes its state. -->
<script lang="ts">
  import { count } from '@/lib/count'
  import type { CatalogueEntry } from '@/lib/grammar/grammar'
  import GrammarPattern from './GrammarPattern.svelte'
  import GrammarStateButtons from './GrammarStateButtons.svelte'

  interface Props {
    entry: CatalogueEntry
    /** How many of its words the user lacks. */
    missing: number
    onOpen: () => void
    onChanged: () => void
  }
  let { entry, missing, onOpen, onChanged }: Props = $props()
</script>

<!-- Only what is near the screen is laid out, as all points take seconds. The height is that of a
  point whose texts fit in one line each. -->
<li
  class="flex items-center [contain-intrinsic-height:auto_4.75rem] [content-visibility:auto]"
  data-point={entry.id}
>
  <button
    type="button"
    class="min-h-14 min-w-0 flex-1 py-2 pl-3.5 text-left"
    onclick={onOpen}
  >
    <span class="block font-medium">{entry.title}</span>
    <span class="block text-sm opacity-80">
      <GrammarPattern pattern={entry.pattern} />
    </span>
    <span class="block text-xs">
      <span class="opacity-60">HSK {entry.level}</span>
      {#if missing}
        <span class="pl-2 text-sky-300">
          {count(missing, 'word')} missing
        </span>
      {/if}
    </span>
  </button>
  <GrammarStateButtons {entry} {onChanged} />
</li>
