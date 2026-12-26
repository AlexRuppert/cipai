<script lang="ts">
  import Card from '@/components/Card.svelte'
  import ListDialog from '@/components/ListDialog.svelte'
  import LoadingBar from '@/components/LoadingBar.svelte'
  import Notice from '@/components/Notice.svelte'
  import { count } from '@/lib/statistics/texts'
  import type { WordListDto } from '@/server/api/word-lists/word-lists.schema'
  import { loadWordLists, wordLists } from '@/stores/word-lists'
  import { ClipboardPaste, FolderPlus, Pencil, Plus } from '@lucide/svelte'
  import { push } from 'svelte-spa-router'

  type List = WordListDto.Output.List

  let isLoading = $state<boolean>(false)
  let hasFailed = $state<boolean>(false)
  let dialog = $state.raw<{ list: List | null; parentId?: number } | null>(null)

  const groups = $derived.by(() => {
    const all = wordLists.value ?? []
    return all
      .filter(({ parentId }) => parentId === null)
      .map((list) => {
        const sections = all.filter(({ parentId }) => parentId === list.id)
        const parts = [list, ...sections]
        return {
          list,
          sections,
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

<section class="relative mx-auto w-full max-w-4xl p-4 sm:p-6 lg:p-8">
  {#if isLoading}<LoadingBar />{/if}
  <div class="mb-3 flex flex-wrap items-center gap-2">
    <h1 class="grow text-2xl font-semibold tracking-tight">Lists</h1>
    <button
      type="button"
      class="btn preset-tonal h-11"
      onclick={() => (dialog = { list: null })}
    >
      <Plus class="size-4" />
      New list
    </button>
    <button
      type="button"
      class="btn preset-tonal h-11"
      onclick={() => push('/import')}
    >
      <ClipboardPaste class="size-4" />
      Paste words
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
      text="Lists group words, such as those of a textbook or an exam. You add them to your library when you are ready. Create a list, or paste words and keep them as one."
    />
  {/if}

  <div class="grid gap-3">
    {#each groups as { list, sections, words, inLibrary } (list.id)}
      <Card border class="animate-rise-in">
        <div class="flex items-center pr-1">
          <a
            href={`#/lists/${list.id}`}
            class="block min-h-14 min-w-0 flex-1 px-4 py-2"
          >
            <span class="block font-medium wrap-anywhere">{list.name}</span>
            {@render amount(words, inLibrary)}
          </a>
          <button
            type="button"
            class="btn-icon size-11 shrink-0"
            aria-label={`New section in ${list.name}`}
            title="New section"
            onclick={() => (dialog = { list: null, parentId: list.id })}
          >
            <FolderPlus class="size-4 opacity-60" />
          </button>
          <button
            type="button"
            class="btn-icon size-11 shrink-0"
            aria-label={`Add words to ${list.name}`}
            title="Add words"
            onclick={() => push(`/import?list=${list.id}`)}
          >
            <Plus class="size-5" />
          </button>
          {@render edit(list)}
        </div>
        {#each sections as section (section.id)}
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
      </Card>
    {/each}
  </div>
</section>

{#if dialog}
  <ListDialog {...dialog} onClose={() => (dialog = null)} />
{/if}
