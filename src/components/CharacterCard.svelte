<script lang="ts">
  import type { CharactersGetResult } from '@/server/api/dictionary/characters/characters.schema'
  import { convertPinyinToToneNumbers } from '@/lib/dictionary/pinyin'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import {
    Book,
    Brush,
    CircleQuestionMark,
    Speech,
    Triangle,
  } from '@lucide/svelte'
  import CharacterDisplay from './CharacterDisplay.svelte'

  import { readAloud } from '@/lib/tts/tts'
  import { definitionsElement, wordFooterElement } from './InfoCard.svelte'

  interface Props extends CustomElement {
    character: CharactersGetResult
  }
  let { character, class: className, ...rest }: Props = $props()

  function getComponentIcon(type: string) {
    switch (type) {
      case 'meaning':
        return Book
      case 'sound':
        return Speech
      case 'iconic':
        return Brush
      case 'simplified':
        return Triangle
      default:
        return CircleQuestionMark
    }
  }

  let components = $derived(
    character.components.filter(
      (component) =>
        component.type != 'deleted' &&
        component.pinyin != 'xx' &&
        !component.definition.includes('characterless'),
    ),
  )
</script>

<div
  class={[
    'card preset-filled-surface-50-950 rounded-lg overflow-hidden',
    className,
  ]}
  {...rest}
>
  <div class="flex flex-col" {...rest}>
    <div class="flex gap-2">
      <CharacterDisplay
        class="text-5xl! p-2 cursor-pointer "
        char={character.char}
        pinyin={character.pinyin}
        viewOptions={{
          showColor: true,
          showPinyin: true,
        }}
        onclick={() => {
          readAloud(character.char, character.pinyin)
        }}
      />

      <div class="flex w-full">
        <span class="vr mr-2"></span>
        <div class="grow">
          <table>
            <tbody class="overflow-auto">
              {#each components as component}
                {@const Icon = getComponentIcon(component.type)}
                <tr class="">
                  <td class="pr-1"> <Icon class="opacity-50 w-[1em] " /></td>
                  <td class="pr-2">
                    <CharacterDisplay
                      char={component.char}
                      pinyinToneNumbers={convertPinyinToToneNumbers(
                        component.pinyin.split(';')[0],
                      )}
                      viewOptions={{
                        pinyinPosition: 'right',
                        showColor: true,
                        showPinyin: true,
                      }}
                    /></td
                  >
                  <td>
                    {component.definition}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        <div
          class={[
            'text-5xl! p-2 opacity-60 place-self-start',
            character.trad === character.char ? 'hidden' : '',
          ]}
        >
          {character.trad}
        </div>
      </div>
    </div>
    <hr class="hr" />

    {@render definitionsElement(character.definitions)}
  </div>
  {@render wordFooterElement(character)}
</div>

<style>
</style>
