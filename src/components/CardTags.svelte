<!-- The tags of a card in one row, as many as fit, and the button to change them. -->
<script lang="ts">
  import { countVisibleTags } from '@/lib/tags/visible-tags'
  import { Popover } from '@skeletonlabs/skeleton-svelte'
  import type { ComponentProps } from 'svelte'
  import CardIcon from './CardIcon.svelte'
  import LazyPopup from './LazyPopup.svelte'
  import TagsPicker, { type Tag } from './TagsPicker.svelte'

  interface Props extends Pick<
    ComponentProps<typeof TagsPicker>,
    'suggestFor' | 'onAssignTags' | 'onRemoveTags' | 'onCreateTags'
  > {
    tags: Tag[]
    /** Shows the words with a tag. Without it, a tap on a tag does nothing. */
    onOpen?: (tag: Tag) => void
  }
  let { tags, onOpen, ...picker }: Props = $props()

  let containerElement = $state<HTMLDivElement>()
  let overflowMeasureElement = $state<HTMLSpanElement>()
  let chipElements = $state<Array<HTMLSpanElement | undefined>>([])
  let visibleTagCount = $state(Infinity)
  const hiddenTagCount = $derived(Math.max(0, tags.length - visibleTagCount))

  function recalculateVisibleTags() {
    if (!containerElement || !overflowMeasureElement) return

    visibleTagCount = countVisibleTags({
      chipWidths: tags.map((_, index) => chipElements[index]?.offsetWidth ?? 0),
      availableWidth: containerElement.clientWidth,
      overflowWidth: overflowMeasureElement.offsetWidth,
      controlWidth: 44,
      gap: 6,
    })
  }

  $effect(() => {
    visibleTagCount = tags.length
    if (!tags.length || !containerElement) return
    // reports once at the start, when the sizes are known anyway
    const observer = new ResizeObserver(recalculateVisibleTags)
    observer.observe(containerElement)
    return () => observer.disconnect()
  })
</script>

{#snippet tagChip(tag: Tag)}
  <!-- the whole height of the row can be tapped -->
  <svelte:element
    this={onOpen ? 'button' : 'span'}
    type={onOpen && 'button'}
    role={onOpen && 'button'}
    title={onOpen && `Show the words with “${tag.name}”`}
    onclick={onOpen && (() => onOpen(tag))}
    class={[
      'chip preset-tonal shrink-0 max-w-full gap-1.5 ring-1 ring-inset p-1',
      onOpen && 'relative after:absolute after:inset-x-0 after:-inset-y-2',
    ]}
    style={`--tw-ring-color: ${tag.color ?? '#64748b'}`}
  >
    <span class="truncate leading-5 pr-1">
      {tag.emoji ? `${tag.emoji} ` : ''}{tag.name}
    </span>
  </svelte:element>
{/snippet}

<div bind:this={containerElement} class="w-full min-w-0">
  <div
    class="flex min-w-0 items-center gap-1 overflow-hidden"
    role="group"
    aria-label="Tags"
  >
    {#each tags as tag, index (tag.id)}
      <span
        bind:this={chipElements[index]}
        class={[index >= visibleTagCount && 'invisible absolute']}
        aria-hidden={index >= visibleTagCount}
      >
        {@render tagChip(tag)}
      </span>
    {/each}

    {#if hiddenTagCount > 0}
      <LazyPopup
        kind="popover"
        class="flex h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center"
        aria-label={`Show ${hiddenTagCount} more tags`}
      >
        {#snippet trigger()}
          <span class="chip preset-tonal">+{hiddenTagCount}</span>
        {/snippet}

        <Popover.Content
          class="max-h-[min(16rem,var(--available-height,16rem))] w-[min(20rem,calc(100vw-2rem))] rounded-md border border-surface-300-700 bg-surface-50-950 p-2 shadow-lg"
        >
          <div class={['flex flex-wrap gap-1.5', onOpen && 'gap-y-4 py-2']}>
            {#each tags as tag (tag.id)}
              {@render tagChip(tag)}
            {/each}
          </div>
        </Popover.Content>
      </LazyPopup>
    {/if}
    <LazyPopup
      kind="popover"
      class="group flex size-11 shrink-0 items-center justify-center"
      aria-label="Edit tags"
      title="Edit tags"
    >
      {#snippet trigger()}
        <CardIcon
          name="pencil"
          class="size-4 opacity-50 group-hover:opacity-100"
        />
      {/snippet}

      <Popover.Content
        class="w-[min(20rem,calc(100vw-2rem))] rounded-md border border-surface-300-700 bg-surface-50-950 p-3 shadow-lg"
      >
        <TagsPicker isPopup {tags} {...picker} />
      </Popover.Content>
    </LazyPopup>
  </div>

  {#if tags.length}
    <span
      bind:this={overflowMeasureElement}
      class="chip preset-tonal invisible absolute min-w-11 whitespace-nowrap"
      aria-hidden="true"
    >
      +{tags.length}
    </span>
  {/if}
</div>
