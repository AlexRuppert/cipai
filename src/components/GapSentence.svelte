<!-- A sentence in which one word is missing. -->
<script lang="ts">
  import type { WordGroup } from '@/lib/grammar/grammar'
  import GrammarPlain from './GrammarPlain.svelte'

  interface Props {
    groups: WordGroup[]
    /** Which group is missing. */
    gap: number
  }
  let { groups, gap }: Props = $props()
</script>

<p class="flex flex-wrap items-start gap-x-1 gap-y-2" lang="zh">
  {#each groups as { words, after }, index}
    <span class="flex items-start">
      {#if index === gap}
        <span
          class="h-9 w-12 rounded-lg border-2 border-dashed border-surface-400"
          role="img"
          aria-label="missing"
        ></span>
      {:else}
        <GrammarPlain {words} />
      {/if}
      {#if after}
        <span class="text-[1.5rem] leading-none opacity-70">{after}</span>
      {/if}
    </span>
  {/each}
</p>
