<!-- Characters of a word that the user knows already, only not with this reading. -->
<script lang="ts">
  import { findOtherReadings } from '@/lib/characters/other-readings'
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import { knownCharacters } from '@/stores/known-characters'
  import Lightbulb from '@lucide/svelte/icons/lightbulb'

  interface Props extends CustomElement {
    word: { charText: string; pinyinText: string }
  }
  let { word, class: className, ...rest }: Props = $props()

  const readings = $derived(findOtherReadings(word, knownCharacters.value))
</script>

{#if readings.length}
  <ul class={['animate-rise-in grid gap-1 text-sm', className]} {...rest}>
    {#each readings as { char, here, known, word: from } (char + here)}
      <li class="flex items-start gap-2">
        <Lightbulb class="mt-1 size-4 shrink-0 text-violet-300" />
        <span>
          You know <span class="text-base" lang="zh">{char}</span> as
          {convertPinyinToToneMarks(known)}{#if from !== char}, from <span
              class="text-base"
              lang="zh"
            >
              {from}
            </span>{/if}. Here it is {convertPinyinToToneMarks(here)}.
        </span>
      </li>
    {/each}
  </ul>
{/if}
