<!-- Lists and their sections, to turn on and off. -->
<script lang="ts">
  import { WordListsApi } from '@/lib/api/word-lists'
  import { namesOf, type NamedList } from '@/lib/word-lists/word-lists'
  import { loadWordLists, wordLists } from '@/stores/word-lists'
  import PickerCreate from './PickerCreate.svelte'
  import PickerRow from './PickerRow.svelte'
  import PickerSearch from './PickerSearch.svelte'

  interface Props {
    /** Offers only these, for filters, and creates none. Otherwise all lists. */
    options?: (NamedList & { count?: number })[]
    chosenIds: readonly number[]
    isDisabled?: boolean
    onToggle: (id: number) => void | Promise<void>
  }
  let { options, chosenIds, isDisabled = false, onToggle }: Props = $props()

  /** From here on, searching is faster than scrolling. */
  const MANY = 6

  let query = $state<string>('')
  let isCreating = $state<boolean>(false)
  let hasFailed = $state<boolean>(false)

  const offered = $derived<(NamedList & { count?: number })[]>(
    options ?? wordLists.value ?? [],
  )
  const names = $derived(namesOf(offered))
  const text = $derived(query.trim().toLocaleLowerCase())
  const found = $derived(
    offered.filter(({ id }) =>
      names.get(id)?.toLocaleLowerCase().includes(text),
    ),
  )
  const canCreate = $derived(
    !options &&
      !!text &&
      !offered.some(
        ({ name, parentId }) =>
          parentId === null && name.toLocaleLowerCase() === text,
      ),
  )

  async function load() {
    hasFailed = !(await loadWordLists())
  }

  async function create() {
    if (!canCreate || isCreating) return
    isCreating = true
    const id = await WordListsApi.create({ name: query.trim() })
    if (id) {
      await loadWordLists()
      query = ''
      await onToggle(id)
    }
    isCreating = false
  }

  // svelte-ignore state_referenced_locally -- who gives options has loaded them
  if (!options) load()
</script>

<form
  class="grid gap-1"
  onsubmit={(event) => {
    event.preventDefault()
    create()
  }}
>
  {#if !options || options.length > MANY}
    <PickerSearch
      bind:query
      placeholder={options ? 'Search lists' : 'Search or create a list'}
      label="Search lists"
    />
  {/if}
  <div class={['overflow-y-auto', options ? 'max-h-60' : 'h-48']}>
    {#each found as { id, name, parentId, count } (id)}
      <PickerRow
        label={(text && names.get(id)) || name}
        state={chosenIds.includes(id) ? 'all' : 'none'}
        detail={count}
        isNested={parentId !== null && !text}
        isDisabled={isDisabled || isCreating}
        onclick={() => onToggle(id)}
      />
    {/each}
    {#if canCreate}
      <PickerCreate name={query.trim()} isDisabled={isCreating} />
    {:else if !found.length}
      <p class="px-2 py-1.5 text-sm opacity-60">
        {#if text}
          No lists found
        {:else if hasFailed}
          The lists could not be loaded.
        {:else if !options && !wordLists.value}
          Loading lists…
        {:else}
          No lists yet. Type a name to create one.
        {/if}
      </p>
    {/if}
  </div>
</form>
