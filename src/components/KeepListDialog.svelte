<!-- Where to keep imported words: in a new list or one that exists. -->
<script lang="ts">
  import { WordListsApi } from '@/lib/api/word-lists'
  import { count } from '@/lib/count'
  import type { WordListDto } from '@/server/api/word-lists/word-lists.schema'
  import { loadWordLists, wordLists } from '@/stores/word-lists'
  import FormDialog from './FormDialog.svelte'

  interface Props {
    words: WordListDto.Input.Word[]
    initialName?: string
    /** Returns whether the list can be saved now. */
    beforeSave?: () => Promise<boolean>
    onSaved: (id: number, name: string) => void
    onClose: () => void
  }
  let {
    words,
    initialName = '',
    beforeSave,
    onSaved,
    onClose,
  }: Props = $props()

  // svelte-ignore state_referenced_locally -- only how it starts
  let name = $state<string>(initialName)
  /** Null for a new list. */
  let listId = $state<number | null>(null)
  let field = $state<HTMLInputElement>()
  let isSaving = $state<boolean>(false)

  const lists = $derived(
    (wordLists.value ?? []).filter(({ parentId }) => parentId === null),
  )

  async function save() {
    if (isSaving) return
    isSaving = true
    if (beforeSave && !(await beforeSave())) {
      isSaving = false
      return
    }
    const list = lists.find(({ id }) => id === listId)
    const id = list
      ? (await WordListsApi.addWords(list.id, words)) && list.id
      : await WordListsApi.create({ name: name.trim(), words })
    isSaving = false
    if (!id) return
    loadWordLists()
    onClose()
    onSaved(id, list?.name ?? name.trim())
  }

  loadWordLists()
</script>

<FormDialog
  title="Keep as a list"
  isChanged={name.trim() !== initialName}
  canSave={(listId !== null || !!name.trim()) && !isSaving}
  firstField={field}
  onSave={save}
  {onClose}
>
  {#if lists.length}
    <label class="grid gap-1 text-sm">
      Add to
      <select bind:value={listId} class="select h-11 text-base">
        <option value={null}>A new list</option>
        {#each lists as list (list.id)}
          <option value={list.id}>{list.name}</option>
        {/each}
      </select>
    </label>
  {/if}
  {#if listId === null}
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
  {/if}
  <p class="text-sm opacity-70">
    All {count(words.length, 'word')}, also those not in the dictionary. Nothing
    is added to your library.
  </p>
</FormDialog>
