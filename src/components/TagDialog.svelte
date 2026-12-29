<!-- Creates a tag, or changes one. Open for as long as it exists. -->
<script lang="ts">
  import { TagsApi } from '@/lib/api/tags'
  import { TAGS_COLORS } from '@/lib/tags/colors'
  import { nextColor } from '@/lib/tags/tagging'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import { allTags, createTag, loadTags } from '@/stores/tags'
  import Check from '@lucide/svelte/icons/check'
  import FormDialog from './FormDialog.svelte'
  import { toaster } from './Toaster.svelte'

  interface Props {
    /** Null for a new one. */
    tag: TagDto.Output.Get | null
    onClose: () => void
  }
  let { tag, onClose }: Props = $props()

  // svelte-ignore state_referenced_locally -- edited here until it is saved
  const before = {
    name: tag?.name ?? '',
    emoji: tag?.emoji ?? '',
    color: tag?.color ?? nextColor(allTags.value ?? []),
  }
  let name = $state<string>(before.name)
  let emoji = $state<string>(before.emoji)
  let color = $state<string>(before.color)
  let field = $state<HTMLInputElement>()
  let isSaving = $state<boolean>(false)

  /** An older tag can have a color of its own. */
  const colors = TAGS_COLORS.includes(before.color)
    ? TAGS_COLORS
    : [before.color, ...TAGS_COLORS]
  const isChanged = $derived(
    name.trim() !== before.name ||
      emoji.trim() !== before.emoji ||
      color !== before.color,
  )

  async function change(id: number) {
    const values = { name: name.trim(), color, emoji: emoji.trim() || null }
    return !!(await TagsApi.update(id, values)) && (await loadTags(), true)
  }

  async function create() {
    const known = allTags.value ?? []
    const created = await createTag({
      name: name.trim(),
      color,
      emoji: emoji.trim() || undefined,
    })
    if (created && known.some(({ id }) => id === created.id))
      toaster.info({
        title: 'Tag exists',
        description: `“${created.name}” is already in the list. You can edit it there.`,
      })
    return !!created
  }

  async function save() {
    if (isSaving || !name.trim() || !isChanged) return
    isSaving = true
    const isSaved = await (tag ? change(tag.id) : create())
    isSaving = false
    if (isSaved) onClose()
  }
</script>

<FormDialog
  title={tag ? 'Change tag' : 'New tag'}
  {isChanged}
  canSave={!!name.trim() && isChanged && !isSaving}
  firstField={field}
  onSave={save}
  {onClose}
>
  <div class="flex gap-2">
    <label class="grid min-w-0 flex-1 gap-1 text-sm">
      Name
      <input
        bind:this={field}
        bind:value={name}
        class="input h-11 text-base"
        type="text"
        maxlength="100"
        placeholder="Such as food or work"
        autocomplete="off"
        enterkeyhint="done"
      />
    </label>
    <label class="grid w-20 shrink-0 gap-1 text-sm">
      Emoji
      <input
        bind:value={emoji}
        class="input h-11 text-base"
        type="text"
        maxlength="8"
        autocomplete="off"
        enterkeyhint="done"
      />
    </label>
  </div>
  <div class="grid gap-1 text-sm" role="radiogroup" aria-label="Color">
    Color
    <div class="grid grid-cols-6">
      {#each colors as option, index (option)}
        {const isOn = $derived(option === color)}
        <button
          type="button"
          class="flex h-11 items-center justify-center"
          role="radio"
          aria-checked={isOn}
          aria-label={`Color ${index + 1}`}
          onclick={() => (color = option)}
        >
          <span
            class={[
              'flex size-8 items-center justify-center rounded-full text-surface-950 ring-offset-2 ring-offset-surface-900 transition-shadow duration-150 motion-reduce:transition-none',
              isOn && 'ring-2 ring-white',
            ]}
            style:background-color={option}
          >
            {#if isOn}<Check class="size-4" />{/if}
          </span>
        </button>
      {/each}
    </div>
  </div>
</FormDialog>
