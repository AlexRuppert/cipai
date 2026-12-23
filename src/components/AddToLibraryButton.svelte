<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import { toaster } from '@/components/Toaster.svelte'
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { TagsApi } from '@/lib/api/tags'
  import { Check, Plus } from '@lucide/svelte'
  import { Popover, Portal } from '@skeletonlabs/skeleton-svelte'
  import TagsPicker, { type TagCreateInput } from './TagsPicker.svelte'

  type Tag = Pick<TagDto.Output.Get, 'id' | 'name' | 'color' | 'emoji'>

  interface Props extends CustomElement {
    phrase: PhraseDto.Output.Get
    isInLibrary?: boolean
    /** Whether the check mark should draw attention, because it is new. */
    isJustAdded?: boolean
    onAdded?: () => void
  }

  let {
    phrase,
    isInLibrary = false,
    isJustAdded = false,
    onAdded,
    class: className,
    ...rest
  }: Props = $props()

  let addButton = $state<HTMLButtonElement>()

  let isOpen = $state(false)
  let stagedTags = $state<Tag[]>([])
  let isAdding = $state(false)

  function resetStagedTags() {
    stagedTags = []
  }

  async function handleAdd() {
    if (isAdding) return

    isAdding = true
    try {
      const result = await FlashcardsApi.createFlashcard(
        phrase,
        stagedTags.map((tag) => tag.name),
      )
      if (result) {
        toaster.success({
          title: 'Added to Library',
          description: `Phrase "${phrase.charText}" added to your library.`,
        })
        isOpen = false
        resetStagedTags()
        onAdded?.()
      }
    } finally {
      isAdding = false
    }
  }
</script>

{#if isInLibrary}
  <span
    class={[
      'inline-flex items-center justify-center text-success-500',
      className,
    ]}
    role="img"
    aria-label="In your library"
    title="In your library"
  >
    <Check class={['size-[1em]', isJustAdded && 'animate-pop-in']} />
  </span>
{:else}
  <Popover
    open={isOpen}
    initialFocusEl={() => addButton ?? null}
    onOpenChange={({ open }) => {
      isOpen = open
      if (!open) resetStagedTags()
    }}
  >
    <Popover.Trigger
      class={['btn-icon-xl', className]}
      aria-label="Add to Library"
      title="Add to Library"
      {...rest}
    >
      <Plus class="size-[1em]" />
    </Popover.Trigger>
    <Popover.Context>
      {#snippet children(api)}
        {#if api().open}
          <Portal>
            <Popover.Positioner>
              <Popover.Content
                class="z-50 w-[min(20rem,calc(100vw-2rem))] rounded-md border border-surface-300-700 bg-surface-50-950 p-3 shadow-lg grid gap-3"
              >
                <TagsPicker
                  inline
                  editable
                  tags={stagedTags}
                  onAssignTags={(tags) => {
                    stagedTags = [...stagedTags, ...tags]
                  }}
                  onRemoveTags={(tags) => {
                    stagedTags = stagedTags.filter(
                      (tag) => !tags.some((removed) => removed.id === tag.id),
                    )
                  }}
                  onCreateTags={async (inputs: TagCreateInput[]) => {
                    const created = await Promise.all(
                      inputs.map((input) => TagsApi.create(input)),
                    )
                    const added = created.filter(
                      (tag): tag is Tag => tag !== null,
                    )
                    stagedTags = [...stagedTags, ...added]
                    return added
                  }}
                />
                <button
                  bind:this={addButton}
                  type="button"
                  class="btn preset-filled-primary h-11"
                  disabled={isAdding}
                  onclick={() => void handleAdd()}
                >
                  Add to Library
                </button>
              </Popover.Content>
            </Popover.Positioner>
          </Portal>
        {/if}
      {/snippet}
    </Popover.Context>
  </Popover>
{/if}
