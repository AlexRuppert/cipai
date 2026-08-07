<script lang="ts">
  import type { Character } from '@/lib/dictionary/character'
  import { getKey } from '@/lib/dictionary/dictionary'
  import { tokenizeChinese } from '@/lib/dictionary/pinyin'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import { Popover, Portal } from '@skeletonlabs/skeleton-svelte'

  import { DictionaryApi } from '@/lib/api'
  import { type CharacterViewOptions } from '@/lib/dictionary/character'
  import CharacterCard from './CharacterCard.svelte'
  import CharacterDisplay from './CharacterDisplay.svelte'
  interface Props extends CustomElement {
    charText: string
    pinyinToneNumbersText: string
    characterViewOptions?: CharacterViewOptions
  }
  let {
    charText,
    pinyinToneNumbersText,
    class: className,
    characterViewOptions,
    ...rest
  }: Props = $props()
  let textTokens = $derived.by(() =>
    tokenizeChinese(charText, pinyinToneNumbersText),
  )

  const loadedCharacters = $state<Record<string, Array<Character | undefined>>>(
    {},
  )
  async function loadPopoverContent(char: string, pinyinToneNumbers: string) {
    const key = getKey(char, pinyinToneNumbers)
    if (loadedCharacters[key]) {
      return
    }

    const characters = await DictionaryApi.getCharacters([char])
    let matches = [
      characters.find((c) => c.key === getKey(char, pinyinToneNumbers)),
    ]

    if (!matches[0] && characters.length > 0) {
      matches = characters
    }
    loadedCharacters[key] = matches.filter(
      (c) => c !== undefined,
    ) as Array<Character>
  }
  //$inspect(charText, usedCharacters)
</script>

<div class={[className]}>
  {#each textTokens as { char, pinyinToneNumbers }, index}
    {@const characters =
      loadedCharacters[getKey(char, pinyinToneNumbers ?? '')]}
    <Popover
      onOpenChange={async () => {
        loadPopoverContent(char, pinyinToneNumbers ?? '')
      }}
    >
      <Popover.Trigger
        ><CharacterDisplay
          {char}
          {pinyinToneNumbers}
          viewOptions={characterViewOptions}
        /></Popover.Trigger
      >
      <Portal>
        <Popover.Positioner>
          <Popover.Content
            class="shadow-lg  rounded-md border border-surface-200-800"
          >
            {#each characters as character}
              <CharacterCard class="w-[min(90vw,400px)]" character={character!}
              ></CharacterCard>

              <Popover.Arrow
                class="[--arrow-size:--spacing(2)] [--arrow-background:var(--color-surface-50-950)]"
              >
                <Popover.ArrowTip />
              </Popover.Arrow>
            {/each}
          </Popover.Content>
        </Popover.Positioner>
      </Portal>
    </Popover>
  {/each}
</div>

<style>
</style>
