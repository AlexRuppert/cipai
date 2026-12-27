<!-- Puts many words into groups, their tags or lists, or takes them out. Every tap is saved at once. -->
<script lang="ts" module>
  export interface Group {
    id: number
    label: string
    color?: string
    /** How many of the words are in it. */
    words: number
  }
</script>

<script lang="ts">
  import { shareOf } from '@/lib/selection'
  import { count } from '@/lib/statistics/texts'
  import Check from '@lucide/svelte/icons/check'
  import Minus from '@lucide/svelte/icons/minus'
  import Plus from '@lucide/svelte/icons/plus'
  import Search from '@lucide/svelte/icons/search'
  import Undo2 from '@lucide/svelte/icons/undo-2'
  import { Dialog } from '@skeletonlabs/skeleton-svelte'
  import BottomSheet from './BottomSheet.svelte'
  import FilterChip from './FilterChip.svelte'

  interface Props {
    /** What a group is called. */
    kind: 'tag' | 'list'
    /** Null while loading. */
    groups: Group[] | null
    /** How many words are selected. */
    total: number
    /** For all words, or only for the given ones. Returns the ids that changed, or null if it failed. */
    onSet: (
      id: number,
      isOn: boolean,
      ids?: number[],
    ) => Promise<number[] | null>
    /** Returns the id of the new group, or null if it failed. */
    onCreate: (name: string) => Promise<number | null>
    onClose: () => void
  }
  let { kind, groups, total, onSet, onCreate, onClose }: Props = $props()

  interface Change {
    id: number
    label: string
    isOn: boolean
    ids: number[]
  }

  let query = $state<string>('')
  let isSaving = $state<boolean>(false)
  /** The last change, for undo. */
  let last = $state.raw<Change | null>(null)

  const name = $derived(query.trim())
  const text = $derived(name.toLocaleLowerCase())
  const found = $derived(
    (groups ?? []).filter(({ label }) =>
      label.toLocaleLowerCase().includes(text),
    ),
  )
  const canCreate = $derived(
    !!groups &&
      !!text &&
      !groups.some(({ label }) => label.toLocaleLowerCase() === text),
  )

  async function set(
    { id, label }: { id: number; label: string },
    isOn: boolean,
  ) {
    const ids = await onSet(id, isOn)
    if (ids) last = ids.length ? { id, label, isOn, ids } : null
    return !!ids
  }

  async function whileSaving(save: () => Promise<unknown>) {
    if (isSaving) return
    isSaving = true
    await save()
    isSaving = false
  }

  const toggle = (group: Group) =>
    whileSaving(() => set(group, shareOf(group.words, total) !== 'all'))

  const create = () =>
    whileSaving(async () => {
      const label = name
      const id = canCreate ? await onCreate(label) : null
      if (id !== null && (await set({ id, label }, true))) query = ''
    })

  const undo = ({ id, isOn, ids }: Change) =>
    whileSaving(async () => {
      if (await onSet(id, !isOn, ids)) last = null
    })
</script>

<BottomSheet
  title={`${kind === 'tag' ? 'Tags' : 'Lists'} of ${count(total, 'word')}`}
  {onClose}
>
  <form
    class="grid gap-1"
    onsubmit={(event) => {
      event.preventDefault()
      create()
    }}
  >
    <div class="flex min-w-0 items-center gap-2">
      <Search class="size-4 shrink-0 opacity-60" />
      <input
        class="input h-11 min-w-0 flex-1 text-base"
        bind:value={query}
        placeholder={`Search or create a ${kind}`}
        aria-label={`Search ${kind}s`}
        maxlength="100"
        autocomplete="off"
        enterkeyhint="done"
      />
    </div>
    <!-- a fixed height, so that nothing moves under the finger -->
    <div class="h-72 overflow-y-auto overscroll-contain">
      {#each found as group (group.id)}
        {const share = $derived(shareOf(group.words, total))}
        <button
          type="button"
          class={[
            'flex min-h-11 w-full items-center gap-2 rounded px-2 text-left transition-colors duration-150 motion-reduce:transition-none',
            share === 'all' && 'bg-primary-500/25',
          ]}
          role="checkbox"
          aria-checked={share === 'some' ? 'mixed' : share === 'all'}
          disabled={isSaving}
          onclick={() => toggle(group)}
        >
          {#if group.color}
            <span
              class="size-3 shrink-0 rounded-full"
              style:background-color={group.color}
            ></span>
          {/if}
          <span class="min-w-0 flex-1 truncate">{group.label}</span>
          {#if share === 'some'}
            <span class="text-sm tabular-nums opacity-70">
              {group.words} of {total}
            </span>
            <Minus class="size-4 shrink-0" />
          {:else if share === 'all'}
            <Check class="size-4 shrink-0" />
          {/if}
        </button>
      {/each}
      {#if canCreate}
        <button
          type="submit"
          class="flex min-h-11 w-full items-center gap-2 px-2 text-left text-primary-400"
          disabled={isSaving}
        >
          <Plus class="size-4 shrink-0" />
          <span class="min-w-0 truncate">Create “{name}”</span>
        </button>
      {:else if !found.length}
        <p class="px-2 py-1.5 text-sm opacity-60">
          {groups ? `No ${kind}s yet. Type a name to create one.` : 'Loading…'}
        </p>
      {/if}
    </div>
  </form>
  <div class="flex h-11 items-center gap-2 text-sm" role="status">
    {#if last}
      {const change = $derived(last)}
      <span class="animate-rise-in min-w-0 flex-1 truncate opacity-70">
        {change.isOn ? 'Added' : 'Removed'} “{change.label}”: {count(
          change.ids.length,
          'word',
        )}
      </span>
      <FilterChip
        label={`Undo ${change.label}`}
        isDisabled={isSaving}
        onclick={() => undo(change)}
      >
        <Undo2 class="size-4" />
        Undo
      </FilterChip>
    {/if}
  </div>
  {#snippet footer()}
    <Dialog.CloseTrigger class="btn preset-filled-primary-500 h-11 flex-1">
      Done
    </Dialog.CloseTrigger>
  {/snippet}
</BottomSheet>
