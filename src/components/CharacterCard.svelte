<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { CharacterDto } from '@/server/api/dictionary/characters/characters.schema'
  import { ChevronRight, PenLine } from '@lucide/svelte'
  import {
    TreeView,
    createTreeViewCollection,
  } from '@skeletonlabs/skeleton-svelte'
  import CharacterDisplay from './CharacterDisplay.svelte'
  import CharacterWords from './CharacterWords.svelte'
  import StrokeOrder from './StrokeOrder.svelte'

  import { readAloud } from '@/lib/speech/tts'
  import { definitionsElement, wordFooterElement } from './InfoCard.svelte'

  interface Props extends CustomElement {
    character: CharacterDto.Output.Get
  }
  let { character, class: className, ...rest }: Props = $props()

  let showsStrokes = $state<boolean>(false)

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
  {const definition = $derived(
    node.definition.includes('radical') ? 'radical' : node.definition,
  )}
  <CharacterDisplay
    char={node.char}
    pinyin={node.pinyin}
    viewOptions={{
      pinyinPosition: 'right',
      showColor: true,
      showPinyin: true,
    }}
  />
  <span class="opacity-50 line-clamp-2">{definition}</span>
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
  <div class="flex flex-col" {...rest}>
    <div class="flex gap-2">
      <div class="flex shrink-0 flex-col items-center">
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
        <button
          type="button"
          class={[
            'btn-icon mb-1 size-11',
            showsStrokes ? 'preset-filled-primary-100-900' : 'preset-tonal',
          ]}
          title="Stroke order"
          aria-label="Stroke order"
          aria-pressed={showsStrokes}
          onclick={() => (showsStrokes = !showsStrokes)}
        >
          <PenLine class="size-5" />
        </button>
      </div>

      <div class="flex w-full">
        <span class="vr mr-2"></span>
        <div class="grow">
          {#if showsStrokes}
            <div class="animate-rise-in">
              <StrokeOrder char={character.char} trad={character.trad} />
            </div>
          {/if}
          <div
            class={['max-h-48 overflow-auto pr-1', showsStrokes && 'hidden']}
          >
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
            (character.trad === character.char || showsStrokes) && 'hidden',
          ]}
        >
          {character.trad}
        </div>
      </div>
    </div>
    <hr class="hr" />

    {@render definitionsElement(character.definitions)}
    <!-- hidden while tracing, so that the card stays short -->
    <div class={[showsStrokes && 'hidden']}>
      <CharacterWords char={character.char} pinyin={character.pinyin} />
    </div>
  </div>
  {@render wordFooterElement(character)}
</div>
