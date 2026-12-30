<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { CharacterDto } from '@/server/api/dictionary/characters/characters.schema'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import {
    TreeView,
    createTreeViewCollection,
  } from '@skeletonlabs/skeleton-svelte'
  import CharacterDisplay from './CharacterDisplay.svelte'
  import CharacterWords from './CharacterWords.svelte'

  import { canHaveAid, describePart } from '@/lib/characters/parts'
  import { describeHsk, NO_RANK } from '@/lib/dictionary/hsk'
  import { getVoicePlace } from '@/lib/speech/place'
  import { readAloud } from '@/lib/speech/tts'
  import { characterAids, wordFamilies } from '@/stores/character-aids'
  import CharacterAid from './CharacterAid.svelte'
  import { definitionsElement, wordFooterElement } from './InfoCard.svelte'
  import SharedAnswerButton from './SharedAnswerButton.svelte'
  import WordFamily from './WordFamily.svelte'

  interface Props extends CustomElement {
    character: CharacterDto.Output.Get
  }
  let { character, class: className, ...rest }: Props = $props()
  const place = getVoicePlace('words')

  type CharacterComponentNode = {
    char: string
    pinyin: string
    definition: string
    children: CharacterComponentNode[]
  }

  let collection = $derived(
    character.decompositionTree
      ? createTreeViewCollection<CharacterComponentNode>({
          nodeToValue: (node) => node.char,
          nodeToString: (node) => node.char,
          rootNode: character.decompositionTree!,
        })
      : undefined,
  )
</script>

{#snippet treeItem(node: CharacterComponentNode, indexPath: number[])}
  <CharacterDisplay
    char={node.char}
    pinyin={node.pinyin}
    viewOptions={{
      pinyinPosition: 'right',
      showColor: true,
      showPinyin: true,
    }}
  />
  <span class="opacity-50 line-clamp-2">{describePart(node.definition)}</span>
{/snippet}
{#snippet treeNode(node: CharacterComponentNode, indexPath: number[])}
  <TreeView.NodeProvider value={{ node, indexPath }}>
    {#if node.children?.length}
      <TreeView.Branch>
        <TreeView.BranchControl
          class="relative bg-transparent *:text-white! p-0 px-2 gap-0   hover:bg-secondary-900/50 rounded-md"
          style="margin-left: calc({(indexPath.length - 1) *
            2} * var(--spacing) * 2)"
        >
          <ChevronRight class="-ml-2 opacity-40 size-4! shrink-0" />
          <TreeView.BranchText>
            {@render treeItem(node, indexPath)}
          </TreeView.BranchText>
        </TreeView.BranchControl>
        <TreeView.BranchContent>
          {#each node.children as childNode, childIndex (childNode)}
            {@render treeNode(childNode, [...indexPath, childIndex])}
          {/each}
        </TreeView.BranchContent>
      </TreeView.Branch>
    {:else}
      <TreeView.Item
        class="bg-transparent text-white! p-0 pl-2"
        style="margin-left: calc({(indexPath.length - 1) *
          2} * var(--spacing) * 2)"
      >
        {@render treeItem(node, indexPath)}
      </TreeView.Item>
    {/if}
  </TreeView.NodeProvider>
{/snippet}
<div
  class={[
    'card preset-filled-surface-50-950 rounded-lg overflow-hidden',
    className,
  ]}
  {...rest}
>
  <div class="flex flex-col">
    <div class="flex gap-2">
      <button
        type="button"
        class="cursor-pointer self-start"
        aria-label={`Read ${character.char} aloud`}
        title="Read aloud"
        onclick={() =>
          readAloud({ text: character.char, pinyin: character.pinyin, place })}
      >
        <CharacterDisplay
          class="text-5xl! p-2"
          char={character.char}
          pinyin={character.pinyin}
          viewOptions={{
            showColor: true,
            showPinyin: true,
          }}
        />
      </button>

      <div class="flex w-full">
        <span class="vr mr-2"></span>
        <div class="grow">
          <div class="max-h-48 overflow-auto pr-1">
            {#if character.decompositionTree}
              <TreeView {collection} class="pt-1">
                <TreeView.Tree>
                  {#each collection?.rootNode.children || [] as node, index (node)}
                    {@render treeNode(node, [index])}
                  {/each}
                </TreeView.Tree>
              </TreeView>
            {/if}
          </div>
        </div>
        <div
          class={[
            'text-5xl! p-2 opacity-60 place-self-start',
            character.trad === character.char && 'hidden',
          ]}
        >
          {character.trad}
        </div>
      </div>
    </div>
    <hr class="hr" />

    {@render definitionsElement(character.definitions)}
    <CharacterAid {character} />
    <WordFamily {character} />
    {#snippet askFamily()}
      <SharedAnswerButton
        label="Word family"
        {character}
        answers={wordFamilies}
      />
    {/snippet}
    <CharacterWords
      char={character.char}
      pinyin={character.pinyin}
      familyAction={wordFamilies.answerFor(character) ? undefined : askFamily}
    />
  </div>
  {#snippet action()}
    <SharedAnswerButton
      label="Memory aid"
      {character}
      answers={characterAids}
    />
  {/snippet}
  <!-- the rank is that among characters, which says nothing about a level -->
  {@render wordFooterElement(
    character,
    describeHsk({ hsk: character.hsk, rank: NO_RANK }),
    !characterAids.answerFor(character) && canHaveAid(character)
      ? action
      : undefined,
  )}
</div>
