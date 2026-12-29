<!-- A common part of characters: what it means, and some characters that it explains. -->
<script lang="ts">
  import type { MeaningPart } from '@/lib/characters/meaning-parts'
  import type { PartCharacter } from '@/lib/characters/part-training'
  import TextDisplay from './TextDisplay.svelte'

  interface Props {
    part: MeaningPart
    examples: PartCharacter[]
  }
  let { part, examples }: Props = $props()

  const SHOWN = 3
</script>

{#if part.hint}
  <p class="text-sm opacity-80">{part.hint}</p>
{/if}
{#if examples.length}
  <ul class="divide-y divide-surface-500/20">
    {#each examples.slice(0, SHOWN) as { char, pinyin, meaning } (char)}
      <li class="flex items-center gap-4 py-2">
        <TextDisplay
          class="shrink-0 cursor-pointer text-3xl"
          charText={char}
          pinyinText={pinyin}
          characterViewOptions={{ showColor: true, showPinyin: true }}
        />
        <p class="line-clamp-2 min-w-0 text-sm">{meaning}</p>
      </li>
    {/each}
  </ul>
{/if}
