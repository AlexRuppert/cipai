<!-- The buttons for the selected words of the library, and what they open. -->
<script lang="ts">
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { TagsApi } from '@/lib/api/tags'
  import { WordListsApi } from '@/lib/api/word-lists'
  import { describeRemoval, describeReset } from '@/lib/flashcard/bulk-texts'
  import { SKILL_NAMES, type Skill } from '@/lib/flashcard/directions'
  import type { Sort } from '@/lib/flashcard/filter'
  import { count } from '@/lib/statistics/texts'
  import { nextColor } from '@/lib/tags/tagging'
  import { loadAnkiFile } from '@/lib/transfer/anki-file'
  import { arrangeLists, namesOf } from '@/lib/word-lists/word-lists'
  import type { SelectionDto } from '@/server/api/flashcards/flashcards.schema'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import { userSettings } from '@/stores/user-settings'
  import { loadWordLists, wordLists } from '@/stores/word-lists'
  import CalendarCog from '@lucide/svelte/icons/calendar-cog'
  import Ellipsis from '@lucide/svelte/icons/ellipsis'
  import ListTree from '@lucide/svelte/icons/list-tree'
  import Sparkles from '@lucide/svelte/icons/sparkles'
  import Tags from '@lucide/svelte/icons/tags'
  import BulkGroups from './BulkGroups.svelte'
  import BulkMore from './BulkMore.svelte'
  import BulkTagging from './BulkTagging.svelte'
  import ConfirmDialog, { type Confirmation } from './ConfirmDialog.svelte'
  import SelectionBar from './SelectionBar.svelte'
  import SkillsDialog from './SkillsDialog.svelte'
  import { toaster } from './Toaster.svelte'

  interface Props {
    ids: number[]
    /** How many of them are not in the current result. */
    hidden: number
    tags: TagDto.Output.Get[]
    /** For the exported file. */
    sort: Sort
    /** The words have changed, and perhaps the tags. */
    onChanged: () => void
    onRemoved: () => void
  }
  let { ids, hidden, tags, sort, onChanged, onRemoved }: Props = $props()

  type Sheet = 'tags' | 'ai' | 'lists' | 'skills' | 'more'
  let sheet = $state<Sheet | null>(null)
  let info = $state.raw<SelectionDto | null>(null)
  let isLoading = $state<boolean>(false)
  let confirmation = $state.raw<Confirmation | null>(null)
  /** Created here, until the parent has them too. */
  let created = $state.raw<TagDto.Output.Get[]>([])
  let hasChanged = false

  const total = $derived(info?.total ?? ids.length)
  const allTags = $derived([
    ...created.filter(({ id }) => !tags.some((tag) => tag.id === id)),
    ...tags,
  ])
  const wordsIn = (groups: SelectionDto['tags'] | undefined, id: number) =>
    groups?.find((group) => group.id === id)?.words ?? 0
  const tagGroups = $derived(
    allTags.map(({ id, name, color, emoji }) => ({
      id,
      label: emoji ? `${emoji} ${name}` : name,
      color,
      words: wordsIn(info?.tags, id),
    })),
  )
  const listGroups = $derived.by(() => {
    if (!wordLists.value) return null
    const names = namesOf(wordLists.value)
    return arrangeLists(wordLists.value).map(({ id }) => ({
      id,
      label: names.get(id)!,
      words: wordsIn(info?.lists, id),
    }))
  })

  /** What the words have now decides what the sheet offers, so it is asked for first. */
  async function open(next: Sheet) {
    if (isLoading) return
    isLoading = true
    const [loaded] = await Promise.all([
      FlashcardsApi.getSelection(ids),
      next === 'lists' && loadWordLists(),
    ])
    isLoading = false
    if (!loaded) return
    info = loaded
    sheet = next
  }

  function close() {
    sheet = null
    if (hasChanged) onChanged()
    hasChanged = false
  }

  /** Corrects how many words are in a group, instead of asking again. */
  function recount(
    kind: 'tags' | 'lists',
    id: number,
    isOn: boolean,
    changed: number[] | null,
  ) {
    if (!changed || !info) return changed
    hasChanged = true
    const words =
      wordsIn(info[kind], id) + (isOn ? changed.length : -changed.length)
    const others = info[kind].filter((group) => group.id !== id)
    info = { ...info, [kind]: [...others, { id, words }] }
    return changed
  }

  async function createTag(name: string) {
    const tag = await TagsApi.create({ name, color: nextColor(allTags) })
    if (!tag) return null
    created = [tag, ...created]
    return tag.id
  }

  async function createList(name: string) {
    const id = await WordListsApi.create({ name })
    if (id !== null) await loadWordLists()
    return id
  }

  async function setSkills(skills: Skill[]) {
    const changed = await FlashcardsApi.setSkillsOfMany(ids, skills)
    if (changed === null) return false
    hasChanged = true
    toaster.success({
      title: skills.length ? 'Skills changed' : 'Excluded from review',
      description: count(changed, 'word'),
    })
    return true
  }

  function confirmReset() {
    if (!info) return
    confirmation = {
      ...describeReset(info, hidden),
      onConfirm: async () => (await FlashcardsApi.resetMany(ids)) !== null,
      onDone: onChanged,
    }
  }

  function confirmRemove() {
    if (!info) return
    confirmation = {
      ...describeRemoval(info, hidden),
      onConfirm: async () => (await FlashcardsApi.removeMany(ids)) !== null,
      onDone: onRemoved,
    }
  }
</script>

<SelectionBar
  isEmpty={!ids.length}
  actions={[
    { label: 'Tags', icon: Tags, onclick: () => open('tags') },
    {
      label: 'Tag with AI',
      icon: Sparkles,
      class: 'text-violet-200',
      onclick: () => (sheet = 'ai'),
    },
    { label: 'Lists', icon: ListTree, onclick: () => open('lists') },
    { label: 'Review', icon: CalendarCog, onclick: () => open('skills') },
    { label: 'More', icon: Ellipsis, onclick: () => open('more') },
  ]}
/>

{#if sheet === 'tags'}
  <BulkGroups
    kind="tag"
    groups={tagGroups}
    {total}
    onSet={async (id, isOn, some = ids) =>
      recount(
        'tags',
        id,
        isOn,
        await FlashcardsApi.setTagOfMany(some, id, isOn),
      )}
    onCreate={createTag}
    onClose={close}
  />
{:else if sheet === 'lists'}
  <BulkGroups
    kind="list"
    groups={listGroups}
    {total}
    onSet={async (id, isOn, some = ids) =>
      recount(
        'lists',
        id,
        isOn,
        await FlashcardsApi.setListOfMany(some, id, isOn),
      )}
    onCreate={createList}
    onClose={close}
  />
{:else if sheet === 'ai'}
  <BulkTagging cards={{ ids }} {tags} onApplied={onChanged} onClose={close} />
{:else if sheet === 'skills' && info}
  <SkillsDialog
    {total}
    initial={info.excluded === info.total
      ? userSettings.value.newWordSkills
      : [...SKILL_NAMES]}
    canExclude={info.excluded < info.total}
    onApply={setSkills}
    onClose={close}
  />
{:else if sheet === 'more' && info}
  <BulkMore
    {total}
    withProgress={info.withProgress}
    onLoadFile={() => loadAnkiFile({ ids, sort })}
    onReset={confirmReset}
    onRemove={confirmRemove}
    onClose={close}
  />
{/if}

{#if confirmation}
  <ConfirmDialog {...confirmation} onClose={() => (confirmation = null)} />
{/if}
