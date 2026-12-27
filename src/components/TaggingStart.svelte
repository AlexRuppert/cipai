<!-- Which words AI should tag, and with which tags. -->
<script lang="ts">
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import { count } from '@/lib/statistics/texts'
  import type { KnownTag, TaggableWord } from '@/lib/tags/tagging'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import { startTagging } from '@/stores/bulk-tagging'
  import Sparkles from '@lucide/svelte/icons/sparkles'
  import X from '@lucide/svelte/icons/x'
  import { Dialog } from '@skeletonlabs/skeleton-svelte'
  import { untrack } from 'svelte'
  import AiKeyNeeded from './AiKeyNeeded.svelte'
  import BottomSheet from './BottomSheet.svelte'
  import FilterChip from './FilterChip.svelte'
  import Notice from './Notice.svelte'
  import TagsPicker, { type TagCreateInput } from './TagsPicker.svelte'

  interface Props {
    cards: FlashcardDto.Input.Cards
    tags: TagDto.Output.Get[]
    onClose: () => void
  }
  let { cards, tags, onClose }: Props = $props()

  /** `isTyped`: does not exist yet, so its id is only for this dialog. */
  type Chosen = KnownTag & { id: number; isTyped?: boolean }

  let words = $state.raw<TaggableWord[] | null>(null)
  let hasFailed = $state<boolean>(false)
  /** Who selected words means these, also if they have tags. */
  let isAll = $state<boolean>(untrack(() => !!cards.ids))
  let chosen = $state.raw<Chosen[]>([])
  let needsKey = $state<boolean>(false)

  const untagged = $derived((words ?? []).filter((w) => !w.tagIds.length))
  const hasBoth = $derived(
    untagged.length > 0 && untagged.length < (words?.length ?? 0),
  )
  const asked = $derived.by(() => {
    if (chosen.length)
      return (words ?? []).filter(({ tagIds }) =>
        chosen.some(({ id }) => !tagIds.includes(id)),
      )
    return isAll || !untagged.length ? (words ?? []) : untagged
  })

  async function load() {
    hasFailed = false
    words = await FlashcardsApi.getForTagging(cards)
    hasFailed = !words
  }
  untrack(() => void load())

  function add(added: Chosen[]) {
    chosen = [...chosen, ...added]
    return true
  }

  const remove = (id: number) =>
    (chosen = chosen.filter((tag) => tag.id !== id))

  const type = async (inputs: TagCreateInput[]) =>
    add(
      inputs.map((input, index) => ({
        ...input,
        emoji: input.emoji || null,
        id: Math.min(0, ...chosen.map(({ id }) => id)) - 1 - index,
        isTyped: true,
      })),
    )

  function start() {
    const allowed = chosen.length
      ? chosen.map(({ isTyped, id, ...look }): KnownTag =>
          isTyped ? look : { id, ...look },
        )
      : tags
    needsKey = !startTagging(asked, allowed, chosen.length > 0)
  }
</script>

<BottomSheet title="Tag with AI" {onClose}>
  {#if hasFailed}
    <Notice
      text="Your words could not be loaded."
      action="Try again"
      onAction={load}
    />
  {:else}
    <Dialog.Description class="pb-1 text-sm opacity-70">
      AI prefers your tags and suggests few new ones. You choose what is saved.
    </Dialog.Description>
    {#if hasBoth && !chosen.length}
      <div class="flex flex-wrap gap-x-1.5" role="group" aria-label="Words">
        <FilterChip isOn={!isAll} onclick={() => (isAll = false)}>
          Without tags
          <span class="opacity-70">{untagged.length}</span>
        </FilterChip>
        <FilterChip isOn={isAll} onclick={() => (isAll = true)}>
          All
          <span class="opacity-70">{words?.length}</span>
        </FilterChip>
      </div>
    {/if}
    <h3 class="heading pt-2 text-sm">Only these tags</h3>
    <p class="text-xs opacity-60">
      Optional, to find all words for a topic, such as food or slang.
    </p>
    <div class="flex flex-wrap gap-x-1.5">
      {#each chosen as tag (tag.id)}
        <span class="animate-rise-in max-w-full">
          <FilterChip
            isOn
            label={`Remove ${tag.name}`}
            onclick={() => remove(tag.id)}
          >
            <span class="truncate">
              {tag.emoji ? `${tag.emoji} ` : ''}{tag.name}
            </span>
            <X class="size-3.5 shrink-0" />
          </FilterChip>
        </span>
      {/each}
    </div>
    <TagsPicker
      inline
      editable
      areAssignedHidden
      tags={chosen}
      onAssignTags={add}
      onCreateTags={type}
    />
  {/if}
  {#snippet footer()}
    <div class="min-w-0 flex-1">
      {#if needsKey}<AiKeyNeeded onLeave={onClose} />{/if}
      <div class="flex gap-2">
        <Dialog.CloseTrigger class="btn preset-tonal h-11">
          Cancel
        </Dialog.CloseTrigger>
        <button
          type="button"
          class="btn preset-filled-primary-500 h-11 min-w-0 flex-1"
          disabled={!asked.length}
          onclick={start}
        >
          <Sparkles class="size-4 shrink-0" />
          {#if !words}
            Ask AI
          {:else if asked.length}
            Ask about {count(asked.length, 'word')}
          {:else}
            No words to tag
          {/if}
        </button>
      </div>
    </div>
  {/snippet}
</BottomSheet>
