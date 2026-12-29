<script lang="ts">
  import { getKey } from '@/lib/dictionary/dictionary'
  import { tokenizeChinese } from '@/lib/dictionary/pinyin'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import { Popover } from '@skeletonlabs/skeleton-svelte'
  import type { Snippet } from 'svelte'

  import { LocalDictionaryApi } from '@/lib/api/dictionary'
  import { type CharacterViewOptions } from '@/lib/dictionary/character'
  import { getVoicePlace } from '@/lib/speech/place'
  import { readAloud } from '@/lib/speech/tts'
  import { userSettings } from '@/stores/user-settings'
  import CharacterDisplay from './CharacterDisplay.svelte'
  import LazyPopup from './LazyPopup.svelte'
  import LoadingBar from './LoadingBar.svelte'
  import Notice from './Notice.svelte'
  import type { CharacterDto } from '@/server/api/dictionary/characters/characters.schema'
  interface Props {
    class?: CustomElement['class']
    charText: string
    pinyinText: string
    characterViewOptions?: CharacterViewOptions
    characterBadge?: Snippet<[index: number]>
    /** The characters to mark, by their index. */
    marked?: readonly number[]
  }
  let {
    charText,
    pinyinText,
    class: className,
    characterViewOptions,
    characterBadge,
    marked = [],
  }: Props = $props()
  const place = getVoicePlace('words')
  let textTokens = $derived.by(() => tokenizeChinese(charText, pinyinText))

  /** Null if they could not be loaded. */
  const loadedCharacters = $state<
    Record<string, CharacterDto.Output.Get[] | null>
  >({})
  async function loadPopoverContent(char: string, pinyin: string) {
    const key = getKey(char, pinyin)
    // after a failure the next tap tries again
    if (loadedCharacters[key]?.length) {
      return
    }

    delete loadedCharacters[key]
    const characters = await LocalDictionaryApi.getCharacters([char])
    if (!characters) {
      loadedCharacters[key] = null
      return
    }
    let matches = [characters.find((c) => c.key === getKey(char, pinyin))]

    if (!matches[0] && characters.length > 0) {
      matches = characters
    }
    loadedCharacters[key] = matches.filter((c) => c !== undefined)
  }
</script>

<div class={['flex flex-wrap items-start', className]}>
  {#each textTokens as { char, pinyin }, index}
    {const characters = $derived(loadedCharacters[getKey(char, pinyin ?? '')])}
    <LazyPopup
      kind="popover"
      class={[
        'inline-flex flex-col items-center',
        marked.includes(index) && 'rounded-lg bg-(--screen)/25',
      ]}
      onOpenChange={(open) => {
        if (!open) return
        if (userSettings.value.readOnTap)
          readAloud({ text: charText, pinyin: pinyinText, place })
        loadPopoverContent(char, pinyin ?? '')
      }}
    >
      {#snippet trigger()}
        {#if characterBadge}
          <div class="h-5 flex items-center justify-center pointer-events-none">
            {@render characterBadge(index)}
          </div>
        {/if}<CharacterDisplay
          {char}
          {pinyin}
          viewOptions={characterViewOptions}
        />
      {/snippet}

      <Popover.Content
        class="max-h-none overflow-visible shadow-lg rounded-md border border-surface-200-800"
      >
        <!-- loaded on the first tap, because it needs much code -->
        <svelte:boundary>
          {const { default: CharacterCard } =
            await import('./CharacterCard.svelte')}
          <!-- inside, so that the arrow is not cut off -->
          <div
            class="max-h-[min(75dvh,var(--available-height,75dvh))] overflow-y-auto rounded-md"
          >
            {#each characters as character}
              <CharacterCard class="w-[min(90vw,400px)]" {character} />
            {:else}
              {#if characters}
                <p class="p-3 text-sm" role="status">
                  There are no details for {char}.
                </p>
              {:else if characters === null}
                <Notice
                  text="The character could not be loaded."
                  action="Try again"
                  onAction={() => loadPopoverContent(char, pinyin ?? '')}
                />
              {:else}
                <div class="relative h-24 w-48"><LoadingBar /></div>
              {/if}
            {/each}
          </div>
          {#snippet pending()}{/snippet}
          {#snippet failed()}
            <p class="p-3 text-sm">This could not be loaded.</p>
          {/snippet}
        </svelte:boundary>
        <Popover.Arrow
          class="[--arrow-size:--spacing(2)] [--arrow-background:var(--color-surface-50-950)]"
        >
          <Popover.ArrowTip />
        </Popover.Arrow>
      </Popover.Content>
    </LazyPopup>
  {/each}
</div>
