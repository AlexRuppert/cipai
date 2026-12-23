<script lang="ts">
  import { getKey } from '@/lib/dictionary/dictionary'
  import { tokenizeChinese } from '@/lib/dictionary/pinyin'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import { Popover, Portal } from '@skeletonlabs/skeleton-svelte'
  import type { Snippet } from 'svelte'

  import { LocalDictionaryApi } from '@/lib/api/dictionary'
  import { type CharacterViewOptions } from '@/lib/dictionary/character'
  import CharacterCard from './CharacterCard.svelte'
  import CharacterDisplay from './CharacterDisplay.svelte'
  import type { CharacterDto } from '@/server/api/dictionary/characters/characters.schema'
  interface Props {
    class?: CustomElement['class']
    charText: string
    pinyinText: string
    characterViewOptions?: CharacterViewOptions
    characterBadge?: Snippet<[index: number]>
  }
  let {
    charText,
    pinyinText,
    class: className,
    characterViewOptions,
    characterBadge,
  }: Props = $props()
  let textTokens = $derived.by(() => tokenizeChinese(charText, pinyinText))

  const loadedCharacters = $state<
    Record<string, Array<CharacterDto.Output.Get | undefined>>
  >({})
  async function loadPopoverContent(char: string, pinyin: string) {
    const key = getKey(char, pinyin)
    if (loadedCharacters[key]) {
      return
    }

    const characters = await LocalDictionaryApi.getCharacters([char])
    let matches = [characters.find((c) => c.key === getKey(char, pinyin))]

    if (!matches[0] && characters.length > 0) {
      matches = characters
    }
    loadedCharacters[key] = matches.filter(
      (c) => c !== undefined,
    ) as Array<CharacterDto.Output.Get>
  }
</script>

<div class={['flex flex-wrap items-start', className]}>
  {#each textTokens as { char, pinyin }, index}
    {const characters = $derived(loadedCharacters[getKey(char, pinyin ?? '')])}
    <Popover
      onOpenChange={async () => {
        loadPopoverContent(char, pinyin ?? '')
      }}
    >
      <Popover.Trigger class="inline-flex flex-col items-center">
        {#if characterBadge}
          <div class="h-5 flex items-center justify-center pointer-events-none">
            {@render characterBadge(index)}
          </div>
        {/if}<CharacterDisplay
          {char}
          {pinyin}
          viewOptions={characterViewOptions}
        />
      </Popover.Trigger>
      <Popover.Context>
        {#snippet children(api)}
          {#if api().open}
            <Portal>
              <Popover.Positioner>
                <Popover.Content
                  class="shadow-lg  rounded-md border border-surface-200-800"
                >
                  {#each characters?.filter((c) => c?.char == char) as character}
                    <CharacterCard
                      class="w-[min(90vw,400px)]"
                      character={character!}
                    ></CharacterCard>
                  {/each}
                  <Popover.Arrow
                    class="[--arrow-size:--spacing(2)] [--arrow-background:var(--color-surface-50-950)]"
                  >
                    <Popover.ArrowTip />
                  </Popover.Arrow>
                </Popover.Content>
              </Popover.Positioner>
            </Portal>
          {/if}
        {/snippet}
      </Popover.Context>
    </Popover>
  {/each}
</div>
