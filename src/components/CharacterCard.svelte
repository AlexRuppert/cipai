<script lang="ts">
  import { LocalDictionaryApi } from '@/lib/api/dictionary'
  import { getKey } from '@/lib/dictionary/dictionary'
  import type { CharacterDto } from '@/server/api/dictionary/characters/characters.schema'
  import {
    convertPinyinToToneNumbers,
    tokenizePinyin,
  } from '@/lib/dictionary/pinyin'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import {
    Book,
    Brush,
    CircleQuestionMark,
    FileIcon,
    FolderIcon,
    Speech,
    Triangle,
  } from '@lucide/svelte'
  import {
    TreeView,
    createTreeViewCollection,
  } from '@skeletonlabs/skeleton-svelte'
  import CharacterDisplay from './CharacterDisplay.svelte'

  import { readAloud } from '@/lib/tts/tts'
  import { definitionsElement, wordFooterElement } from './InfoCard.svelte'

  interface Props extends CustomElement {
    character: CharacterDto.Output.Get
  }
  let { character, class: className, ...rest }: Props = $props()

  type CharacterComponent = CharacterDto.Output.Get['components'][number]

  type CharacterComponentNode = {
    id: string
    key: string
    char: string
    pinyin: string
    definition: string
    relationType: CharacterComponent['type']
    children: CharacterComponentNode[]
  }

  function isVisibleComponent(component: CharacterComponent): boolean {
    return (
      component.type !== 'deleted' &&
      component.pinyin !== 'xx' &&
      !component.definition.includes('characterless')
    )
  }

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
  const loadedCharacters: Record<string, CharacterDto.Output.Get> = {}
  async function loadComponentTree(
    components: CharacterComponent[],
    depth: number,
  ): Promise<CharacterComponentNode[]> {
    if (depth > 6) {
      return []
    }
    if (!components || components.length === 0) {
      return []
    }
    // Snapshot every reactive field up front (not per-iteration) since the
    // loop below awaits, and reading proxied state after an await mid-loop
    // still triggers await_reactivity_loss on later iterations.
    const visibleComponents = components
      .filter(isVisibleComponent)
      .map((component) => {
        const normalizedPinyin = tokenizePinyin(component.pinyin)[0]
        return {
          id: component.id.toString(),
          char: component.char,
          pinyin: normalizedPinyin,
          definition: component.definition,
          relationType: component.type,
          key: getKey(component.char, normalizedPinyin),
        }
      })

    const componentNodes: CharacterComponentNode[] = []
    for (const component of visibleComponents) {
      let lookup =
        loadedCharacters[component.key] ??
        (await LocalDictionaryApi.getCharacters([component.key]))[0]

      if (lookup && !loadedCharacters[component.key]) {
        loadedCharacters[component.key] = lookup
      }

      const children = await loadComponentTree(lookup?.components, depth + 1)

      componentNodes.push({
        id: component.id,
        key: component.key,
        char: component.char,
        pinyin: component.pinyin,
        definition: component.definition,
        relationType: component.relationType,
        children,
      })
    }
    return componentNodes
  }

  let componentTree = $derived(await loadComponentTree(character.components, 0))

  //$inspect(character)
  //console.log(await componentTree)
</script>

{#snippet treeNode(node: CharacterComponentNode, indexPath: number[])}
  <TreeView.NodeProvider value={{ node, indexPath }}>
    {@const Icon = getComponentIcon(node.relationType)}
    {#if node.children?.length}
      <TreeView.Branch>
        <TreeView.BranchControl
          class="bg-transparent *:text-white! p-0 px-2 gap-0   hover:bg-secondary-900/50 rounded-md"
          style="margin-left: calc({(indexPath.length - 1) *
            2} * var(--spacing) * 2)"
        >
          <TreeView.BranchText>
            <Icon class="size-4" />
            <CharacterDisplay
              char={node.char}
              pinyin={node.pinyin}
              viewOptions={{
                pinyinPosition: 'right',
                showColor: true,
                showPinyin: true,
              }}
            />
            <span class="opacity-50">{node.definition}</span>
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
        <Icon class="size-4 opacity-50" />
        <CharacterDisplay
          char={node.char}
          pinyin={node.pinyin}
          viewOptions={{
            pinyinPosition: 'right',
            showColor: true,
            showPinyin: true,
          }}
        />
        <span class="opacity-50">{node.definition}</span>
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
          <div class="max-h-56 overflow-auto pr-1">
            {#await componentTree}
              <div></div>
            {:then tree}
              {@const collection =
                createTreeViewCollection<CharacterComponentNode>({
                  nodeToValue: (node) => node.id,
                  nodeToString: (node) => node.char,
                  rootNode: {
                    id: 'root',
                    char: '',
                    pinyin: '',
                    definition: '',
                    relationType: 'meaning',
                    key: getKey('', ''),
                    children: tree,
                  },
                })}
              <TreeView {collection} class="pt-1">
                <TreeView.Tree>
                  {#each collection.rootNode.children || [] as node, index (node)}
                    {@render treeNode(node, [index])}
                  {/each}
                </TreeView.Tree>
              </TreeView>
            {/await}
          </div>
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
