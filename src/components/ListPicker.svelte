<!-- Lists and their sections, to turn on and off. -->
<script lang="ts">
  import { WordListsApi } from '@/lib/api/word-lists'
  import { namesOf, type NamedList } from '@/lib/word-lists/word-lists'
  import { loadWordLists, wordLists } from '@/stores/word-lists'
  import Check from '@lucide/svelte/icons/check'
  import Plus from '@lucide/svelte/icons/plus'
  import Search from '@lucide/svelte/icons/search'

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
    <div class="flex min-w-0 items-center gap-2">
      <Search class="size-4 shrink-0 opacity-60" />
      <input
        class="input h-11 min-w-0 flex-1 text-base"
        bind:value={query}
        placeholder={options ? 'Search lists' : 'Search or create a list'}
        aria-label="Search lists"
        maxlength="100"
        autocomplete="off"
        enterkeyhint="done"
      />
    </div>
  {/if}
  <div class={['overflow-y-auto', options ? 'max-h-60' : 'h-48']}>
    {#each found as { id, name, parentId, count } (id)}
      {const isOn = $derived(chosenIds.includes(id))}
      <button
        type="button"
        class={[
          'flex min-h-11 w-full items-center gap-2 rounded px-2 text-left transition-colors duration-150 motion-reduce:transition-none',
          parentId !== null && !text && 'pl-6',
          isOn && 'bg-primary-500/25',
        ]}
        aria-pressed={isOn}
        disabled={isDisabled || isCreating}
        onclick={() => onToggle(id)}
      >
        <span class="min-w-0 flex-1 truncate">
          {text ? names.get(id) : name}
        </span>
        {#if count !== undefined}
          <span class="text-sm tabular-nums opacity-60">{count}</span>
        {/if}
        {#if isOn}<Check class="size-4 shrink-0" />{/if}
      </button>
    {/each}
    {#if canCreate}
      <button
        type="submit"
        class="flex min-h-11 w-full items-center gap-2 px-2 text-left text-primary-400"
        disabled={isCreating}
      >
        <Plus class="size-4 shrink-0" />
        <span class="min-w-0 truncate">Create “{query.trim()}”</span>
      </button>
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
