<!-- Two confused words or characters side by side, with what differs marked. -->
<script lang="ts">
  import { LocalDictionaryApi } from '@/lib/api/dictionary'
  import { MEANING_PARTS } from '@/lib/characters/meaning-parts'
  import { describePart } from '@/lib/characters/parts'
  import { meaningOf } from '@/lib/flashcard/introduction'
  import {
    compareParts,
    differentChars,
    differentPair,
    type Pair,
  } from '@/lib/mix-ups/untangle'
  import type { CharacterDto } from '@/server/api/dictionary/characters/characters.schema'
  import ReadButton from './ReadButton.svelte'
  import TextDisplay from './TextDisplay.svelte'

  interface Props {
    pair: Pair
  }
  let { pair }: Props = $props()

  const marked = $derived(differentChars(pair))
  const chars = $derived(differentPair(pair))
  /** For the parts; the words are there without them. */
  let entries = $state.raw<CharacterDto.Output.Get[]>([])
  async function loadEntries(wanted: string[]) {
    entries = (await LocalDictionaryApi.getCharacters(wanted)) ?? []
  }
  // svelte-ignore state_referenced_locally -- one component per pair
  if (chars) loadEntries([...chars])

  const partsOf = (char: string) =>
    entries.find((entry) => entry.char === char && entry.decompositionTree)
      ?.decompositionTree?.children ?? []
  const parts = $derived(
    chars && compareParts(partsOf(chars[0]), partsOf(chars[1])),
  )

  const describe = ({
    char,
    definition,
  }: {
    char: string
    definition: string
  }) =>
    MEANING_PARTS.find((part) => part.char === char)?.meaning ??
    describePart(definition).split(/[;,/]/)[0]!
</script>

<div class="grid grid-cols-2 gap-3">
  {#each pair as word, index (index)}
    <section
      class="flex min-w-0 flex-col items-center gap-2 rounded-lg bg-surface-500/10 px-2 py-3"
      aria-label={word.charText}
    >
      <TextDisplay
        class="cursor-pointer justify-center text-4xl"
        charText={word.charText}
        pinyinText={word.pinyinText}
        characterViewOptions={{ showColor: true, showPinyin: true }}
        marked={marked[index]}
      />
      <p class="line-clamp-3 grow text-center text-sm">{meaningOf(word)}</p>
      <ReadButton charText={word.charText} pinyinText={word.pinyinText} />
    </section>
  {/each}
</div>
{#if parts && chars}
  <div class="animate-rise-in grid grid-cols-2 gap-3">
    {#each parts as own, index (index)}
      <section
        class="grid min-w-0 content-start gap-1 px-2 text-sm"
        aria-label={`Parts of ${chars[index]}`}
      >
        {#each own as part, place (place)}
          <p class="flex min-w-0 items-baseline gap-2">
            <span
              class={[
                'shrink-0 rounded px-1 text-2xl',
                part.isOnlyHere && 'bg-(--screen)/25',
              ]}
              lang="zh"
            >
              {part.char}
            </span>
            <span class="truncate">{describe(part)}</span>
          </p>
        {/each}
      </section>
    {/each}
  </div>
{/if}
