<!-- Chooses tags for words that are not in the library yet. -->
<script lang="ts">
  import { TagsApi } from '@/lib/api/tags'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import type { TaggedPhrase } from '@/stores/tag-suggestions'
  import TagsPicker, { type TagCreateInput } from './TagsPicker.svelte'

  type Tag = Pick<TagDto.Output.Get, 'id' | 'name' | 'color' | 'emoji'>

  interface Props {
    tags: Tag[]
    /** The word, if it is only one, for suggestions by AI. */
    suggestFor?: TaggedPhrase
    onChange: (tags: Tag[]) => void
  }
  let { tags, suggestFor, onChange }: Props = $props()

  function add(added: Tag[]) {
    onChange([...tags, ...added])
    return true
  }

  function remove(removed: Tag[]) {
    onChange(tags.filter((tag) => !removed.some(({ id }) => id === tag.id)))
    return true
  }

  async function create(inputs: TagCreateInput[]) {
    const created = await Promise.all(inputs.map((i) => TagsApi.create(i)))
    const added = created.filter((tag) => tag !== null)
    return added.length > 0 && add(added)
  }
</script>

<TagsPicker
  inline
  editable
  {tags}
  {suggestFor}
  onAssignTags={add}
  onRemoveTags={remove}
  onCreateTags={create}
/>
