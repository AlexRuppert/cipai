<!-- Below a list of new words: adds the chosen ones to the library with tags, or as known. -->
<script lang="ts" generics="T">
  import { count } from '@/lib/count'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import Check from '@lucide/svelte/icons/check'
  import Plus from '@lucide/svelte/icons/plus'
  import TagIcon from '@lucide/svelte/icons/tag'
  import LazyPopup from './LazyPopup.svelte'
  import NewWordTags from './NewWordTags.svelte'
  import PopoverCard from './PopoverCard.svelte'

  type Tag = Pick<TagDto.Output.Get, 'id' | 'name' | 'color' | 'emoji'>

  interface Props {
    chosen: T[]
    // Each says whether that worked.
    onAdd: (words: T[], tagNames: string[]) => Promise<boolean>
    onKnown: (words: T[]) => Promise<boolean>
    /** After that worked, to choose others. */
    onDone: () => void
  }
  let { chosen, onAdd, onKnown, onDone }: Props = $props()

  /** From here on it is worth saying that learning them takes a while. */
  const MANY = 10

  let tags = $state.raw<Tag[]>([])
  let isSaving = $state<boolean>(false)
  /** What was just done; a toast would cover the buttons. */
  let message = $state<string>('')

  async function save(send: () => Promise<boolean>, done: string) {
    if (isSaving) return
    isSaving = true
    const words = count(chosen.length, 'word')
    const succeeded = await send()
    isSaving = false
    if (!succeeded) return
    onDone()
    message = `${words} ${done}`
  }
</script>

<div
  class="sticky bottom-0 flex flex-col gap-2 border-t border-surface-300-700 bg-surface-50-950 p-2 pt-2 text-sm"
>
  <p class="px-1 opacity-70 empty:hidden" role="status">
    {#if chosen.length > MANY}
      New words come a few at a time, after the words that are due.
    {:else if !chosen.length}{message}{/if}
  </p>
  <div class="flex gap-2">
    <LazyPopup
      kind="popover"
      class={[
        'btn h-11 max-w-28 px-3',
        tags.length ? 'preset-tonal-primary' : 'preset-tonal',
      ]}
      aria-label="Tags for these words"
      title="Tags for these words"
    >
      {#snippet trigger()}
        <TagIcon class="size-4 shrink-0" />
        {#if tags.length}
          <span class="truncate">
            {tags.map(({ name }) => name).join(', ')}
          </span>
        {/if}
      {/snippet}
      <PopoverCard>
        <NewWordTags {tags} onChange={(next) => (tags = next)} />
      </PopoverCard>
    </LazyPopup>
    <button
      type="button"
      class="btn preset-tonal h-11 px-3"
      disabled={!chosen.length || isSaving}
      onclick={() => save(() => onKnown(chosen), 'added as known')}
    >
      <Check class="size-4" />
      I know {chosen.length === 1 ? 'it' : 'them'}
    </button>
    <button
      type="button"
      class="btn preset-filled-primary-500 h-11 min-w-0 flex-1 px-3"
      disabled={!chosen.length || isSaving}
      onclick={() =>
        save(
          () =>
            onAdd(
              chosen,
              tags.map(({ name }) => name),
            ),
          'added to your library',
        )}
    >
      <Plus class="size-4 shrink-0" />
      Add {chosen.length || ''}
    </button>
  </div>
</div>
