<script lang="ts">
  import ActionMenu from '@/components/ActionMenu.svelte'
  import Card from '@/components/Card.svelte'
  import ListDialog from '@/components/ListDialog.svelte'
  import LoadingBar from '@/components/LoadingBar.svelte'
  import Notice from '@/components/Notice.svelte'
  import { toaster } from '@/components/Toaster.svelte'
  import { WordListsApi } from '@/lib/api/word-lists'
  import { count } from '@/lib/count'
  import {
    createHskList,
    HSK_LISTS,
    type HskLevel,
  } from '@/lib/word-lists/hsk-lists'
  import { nextSection } from '@/lib/word-lists/word-lists'
  import type { WordListDto } from '@/server/api/word-lists/word-lists.schema'
  import { loadWordLists, wordLists } from '@/stores/word-lists'
  import Bot from '@lucide/svelte/icons/bot'
  import ChevronDown from '@lucide/svelte/icons/chevron-down'
  import ClipboardPaste from '@lucide/svelte/icons/clipboard-paste'
  import FolderPlus from '@lucide/svelte/icons/folder-plus'
  import Pencil from '@lucide/svelte/icons/pencil'
  import Plus from '@lucide/svelte/icons/plus'
  import { push } from 'svelte-spa-router'
  import { SvelteSet } from 'svelte/reactivity'

  type List = WordListDto.Output.List

  /** With more sections, only the one to go on with is shown at first. */
  const MANY_SECTIONS = 5

  const unfoldedIds = new SvelteSet<number>()

  let isLoading = $state<boolean>(false)
  let hasFailed = $state<boolean>(false)
  let dialog = $state.raw<{ list: List | null; parentId?: number } | null>(null)
  let addingLevel = $state<HskLevel | null>(null)

  const offered = $derived(
    HSK_LISTS.filter(
      ({ name }) =>
        !wordLists.value?.some(
          (list) => list.parentId === null && list.name === name,
        ),
    ),
  )
  const groups = $derived.by(() => {
    const all = wordLists.value ?? []
    return all
      .filter(({ parentId }) => parentId === null)
      .map((list) => {
        const sections = all.filter(({ parentId }) => parentId === list.id)
        const parts = [list, ...sections]
        const next = nextSection(sections)
        const isLong = sections.length > MANY_SECTIONS
        const isFolded = isLong && !unfoldedIds.has(list.id)
        return {
          list,
          sections,
          isLong,
          isFolded,
          shown: isFolded && next ? [next] : sections,
          words: parts.reduce((sum, { words }) => sum + words, 0),
          inLibrary: parts.reduce((sum, { inLibrary }) => sum + inLibrary, 0),
        }
      })
  })

  async function load() {
    isLoading = true
    hasFailed = !(await loadWordLists())
    isLoading = false
  }

  function toggleSections(id: number) {
    if (!unfoldedIds.delete(id)) unfoldedIds.add(id)
  }

  async function addHskList(level: HskLevel) {
    if (addingLevel) return
    addingLevel = level
    try {
      const id = await WordListsApi.create(await createHskList(level))
      if (id) await push(`/lists/${id}`)
    } catch {
      toaster.error({
        title: 'Not added',
        description: 'The words could not be loaded.',
      })
    }
    addingLevel = null
  }

  load()
</script>

{#snippet amount(words: number, inLibrary: number)}
  <span class="block text-sm opacity-60">
    {#if words}
      {count(words, 'word')}, {inLibrary === words ? 'all' : inLibrary} in your library
    {:else}
      No words yet
    {/if}
  </span>
{/snippet}

{#snippet edit(list: List)}
  <button
    type="button"
    class="btn-icon size-11 shrink-0"
    aria-label={`Change ${list.name}`}
    title="Change"
    onclick={() => (dialog = { list })}
  >
    <Pencil class="size-4 opacity-60" />
  </button>
{/snippet}

<section class="page">
  {#if isLoading || addingLevel}<LoadingBar />{/if}
  <h1 class="sr-only">Lists</h1>
  <!-- as wide as their labels need, so that all fit in one row -->
  <div class="mb-3 flex gap-2">
    <button
      type="button"
      class="btn preset-tonal h-11 flex-auto px-2"
      onclick={() => (dialog = { list: null })}
    >
      <Plus class="size-4 text-(--screen)" />
      New list
    </button>
    <button
      type="button"
      class="btn preset-tonal h-11 flex-auto px-2"
      onclick={() => push('/import')}
    >
      <ClipboardPaste class="size-4 text-(--screen)" />
      Paste words
    </button>
    <button
      type="button"
      class="btn preset-tonal h-11 flex-auto px-2"
      title="Words for a situation"
      onclick={() => push('/lists/suggest')}
    >
      <Bot class="size-4 text-violet-300" />
      Ask AI
    </button>
  </div>

  {#if hasFailed && !wordLists.value}
    <Notice
      text="Your lists could not be loaded."
      action="Try again"
      onAction={load}
    />
  {:else if wordLists.value && !groups.length}
    <Notice
      text="Lists group words, such as those of a textbook or an exam. You add them to your library when you are ready. Create a list, paste words and keep them as one, let AI suggest words for a situation, or take a ready-made list."
    />
  {/if}

  <div class="grid gap-3">
    {#each groups as { list, sections, shown, isLong, isFolded, words, inLibrary } (list.id)}
      <Card border class="animate-rise-in">
        <div class="flex items-center pr-1">
          <a
            href={`#/lists/${list.id}`}
            class="block min-h-14 min-w-0 flex-1 px-4 py-2"
          >
            <span class="block font-medium wrap-anywhere">{list.name}</span>
            {@render amount(words, inLibrary)}
          </a>
          <ActionMenu
            label={`More actions for ${list.name}`}
            actions={[
              {
                label: 'Add words',
                icon: Plus,
                onSelect: () => push(`/import?list=${list.id}`),
              },
              {
                label: 'New section…',
                icon: FolderPlus,
                onSelect: () => (dialog = { list: null, parentId: list.id }),
              },
              {
                label: 'Change this list…',
                icon: Pencil,
                onSelect: () => (dialog = { list }),
              },
            ]}
          />
        </div>
        {#each shown as section (section.id)}
          <div class="flex items-center border-t border-surface-500/20 pr-1">
            <a
              href={`#/lists/${list.id}?section=${section.id}`}
              class="block min-h-14 min-w-0 flex-1 py-2 pr-4 pl-8"
            >
              <span class="block wrap-anywhere">{section.name}</span>
              {@render amount(section.words, section.inLibrary)}
            </a>
            {@render edit(section)}
          </div>
        {/each}
        {#if isLong}
          <button
            type="button"
            class="flex min-h-11 w-full items-center gap-2 border-t border-surface-500/20 pr-4 pl-8 text-left text-sm"
            aria-expanded={!isFolded}
            onclick={() => toggleSections(list.id)}
          >
            <span class="flex-1">
              {isFolded ? `All ${sections.length} sections` : 'Fewer sections'}
            </span>
            <ChevronDown
              class={[
                'size-4 opacity-60 transition-transform duration-150 motion-reduce:transition-none',
                !isFolded && 'rotate-180',
              ]}
            />
          </button>
        {/if}
      </Card>
    {/each}
  </div>

  {#if wordLists.value && offered.length}
    <h2 class="heading mt-6 text-lg">Ready-made lists</h2>
    <p class="mb-2 text-sm opacity-60">
      The most common words first, in parts of 25. They wait in the list until
      you add them to your library.
    </p>
    <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {#each offered as { level, name, words } (level)}
        <button
          type="button"
          class="btn preset-tonal h-14 flex-col gap-0"
          disabled={addingLevel !== null}
          onclick={() => addHskList(level)}
        >
          <span class="font-medium">{name}</span>
          <span class="text-sm opacity-60">{count(words, 'word')}</span>
        </button>
      {/each}
    </div>
  {/if}
</section>

{#if dialog}
  <ListDialog {...dialog} onClose={() => (dialog = null)} />
{/if}
