<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import { toaster } from '@/components/Toaster.svelte'
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { Check, Plus } from '@lucide/svelte'
  import { Popover } from '@skeletonlabs/skeleton-svelte'
  import LazyPopup from './LazyPopup.svelte'
  import NewWordTags from './NewWordTags.svelte'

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

  /** `isOnlySaved`: kept in the library, but never asked. */
  async function handleAdd(isOnlySaved = false) {
    if (isAdding) return

    isAdding = true
    try {
      const result = await FlashcardsApi.createFlashcard(
        phrase,
        stagedTags.map((tag) => tag.name),
        isOnlySaved ? [] : undefined,
      )
      if (result) {
        toaster.success({
          title: isOnlySaved ? 'Saved without review' : 'Added to Library',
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
  <LazyPopup
    kind="popover"
    bind:open={isOpen}
    initialFocusEl={() => addButton ?? null}
    onOpenChange={(open) => {
      if (!open) resetStagedTags()
    }}
    class={[
      'btn-icon-xl inline-flex min-h-11 min-w-11 items-center justify-center',
      className,
    ]}
    aria-label="Add to Library"
    title="Add to Library"
    {...rest}
  >
    {#snippet trigger()}
      <Plus class="size-[1em]" />
    {/snippet}

    <Popover.Content
      class="w-[min(20rem,calc(100vw-2rem))] rounded-md border border-surface-300-700 bg-surface-50-950 p-3 shadow-lg grid gap-3"
    >
      <NewWordTags tags={stagedTags} onChange={(tags) => (stagedTags = tags)} />
      <button
        bind:this={addButton}
        type="button"
        class="btn preset-filled-primary h-11"
        disabled={isAdding}
        onclick={() => void handleAdd()}
      >
        Add to Library
      </button>
      <button
        type="button"
        class="btn preset-tonal h-11"
        disabled={isAdding}
        onclick={() => void handleAdd(true)}
      >
        Only save, no review
      </button>
    </Popover.Content>
  </LazyPopup>
{/if}
