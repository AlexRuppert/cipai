<!-- Creates a list or section, or changes one. Open for as long as it exists. -->
<script lang="ts">
  import { WordListsApi } from '@/lib/api/word-lists'
  import type { WordListDto } from '@/server/api/word-lists/word-lists.schema'
  import { loadWordLists, wordLists } from '@/stores/word-lists'
  import Trash2 from '@lucide/svelte/icons/trash-2'
  import ConfirmDialog from './ConfirmDialog.svelte'
  import FormDialog from './FormDialog.svelte'

  interface Props {
    /** Null for a new one. */
    list: WordListDto.Output.List | null
    /** Where a new one is, if it is to be a section. */
    parentId?: number | null
    onDeleted?: () => void
    onClose: () => void
  }
  let { list, parentId = null, onDeleted, onClose }: Props = $props()

  // svelte-ignore state_referenced_locally -- edited here until it is saved
  const before = {
    name: list?.name ?? '',
    parentId: list?.parentId ?? parentId,
  }
  let name = $state<string>(before.name)
  let chosenParent = $state<number | null>(before.parentId)
  let field = $state<HTMLInputElement>()
  let isSaving = $state<boolean>(false)
  let isDeleting = $state<boolean>(false)

  const all = $derived(wordLists.value ?? [])
  const hasSections = $derived(all.some((other) => other.parentId === list?.id))
  const parents = $derived(
    all.filter((other) => other.parentId === null && other.id !== list?.id),
  )
  const isChanged = $derived(
    name.trim() !== before.name || chosenParent !== before.parentId,
  )

  async function save() {
    if (isSaving || !name.trim() || (list && !isChanged)) return
    isSaving = true
    const values = { name: name.trim(), parentId: chosenParent }
    const id = list
      ? (await WordListsApi.change(list.id, values)) && list.id
      : await WordListsApi.create(values)
    if (id) await loadWordLists()
    isSaving = false
    if (id) onClose()
  }

  async function remove() {
    // read before, because this dialog is gone afterwards
    const done = onDeleted
    if (!list || !(await WordListsApi.remove(list.id))) return false
    finish = () => {
      loadWordLists()
      done?.()
    }
    return true
  }
  let finish = () => {}
</script>

{#if list && isDeleting}
  <ConfirmDialog
    title={`Delete “${list.name}”?`}
    description={`${hasSections ? 'Its sections are deleted too. ' : ''}Words in your library stay there.`}
    confirmLabel="Delete"
    onConfirm={remove}
    onDone={() => finish()}
    {onClose}
  />
{:else}
  <FormDialog
    title={list
      ? `Change ${list.parentId === null ? 'list' : 'section'}`
      : parentId === null
        ? 'New list'
        : 'New section'}
    {isChanged}
    canSave={!!name.trim() && isChanged && !isSaving}
    firstField={field}
    onSave={save}
    {onClose}
  >
    <label class="grid gap-1 text-sm">
      Name
      <input
        bind:this={field}
        bind:value={name}
        class="input h-11 text-base"
        maxlength="100"
        placeholder="Such as a textbook or a topic"
        autocomplete="off"
        enterkeyhint="done"
      />
    </label>
    {#if parents.length && !hasSections}
      <label class="grid gap-1 text-sm">
        Section of
        <select bind:value={chosenParent} class="select h-11 text-base">
          <option value={null}>No other list</option>
          {#each parents as parent (parent.id)}
            <option value={parent.id}>{parent.name}</option>
          {/each}
        </select>
      </label>
    {/if}
    {#if list}
      <button
        type="button"
        class="btn h-11 justify-self-start opacity-70"
        onclick={() => (isDeleting = true)}
      >
        <Trash2 class="size-4" />
        Delete
      </button>
    {/if}
  </FormDialog>
{/if}
