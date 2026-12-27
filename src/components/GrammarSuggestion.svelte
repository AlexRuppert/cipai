<!-- The one grammar point to learn next, on top of the list. -->
<script lang="ts">
  import type { CatalogueEntry } from '@/lib/grammar/grammar'
  import GrammarPattern from './GrammarPattern.svelte'
  import GrammarStateButtons from './GrammarStateButtons.svelte'

  interface Props {
    entry: CatalogueEntry
    onOpen: () => void
    onChanged: () => void
  }
  let { entry, onOpen, onChanged }: Props = $props()
</script>

<section
  class="flex h-full items-center rounded-lg bg-primary-500/15 pl-3.5 ring-1 ring-primary-400/40 ring-inset"
  aria-label="Next for you"
>
  {#key entry.id}
    <button
      type="button"
      class="animate-rise-in min-w-0 flex-1 py-2 text-left"
      onclick={onOpen}
    >
      <span class="heading block text-sm">Next for you</span>
      <span class="block truncate font-medium">{entry.title}</span>
      <span class="block truncate text-sm opacity-80">
        <GrammarPattern pattern={entry.pattern} />
      </span>
    </button>
    <GrammarStateButtons {entry} {onChanged} />
  {/key}
</section>
