<!-- One text in the list, with how hard it is for the user. -->
<script lang="ts">
  import { describeLevel, withShare } from '@/lib/reader/reading'
  import { addedAt } from '@/lib/reader/text-filter'
  import { shortDate } from '@/lib/short-date'
  import type { ReaderDto } from '@/server/api/reader/reader.schema'
  import Check from '@lucide/svelte/icons/check'
  import Circle from '@lucide/svelte/icons/circle'
  import CircleCheck from '@lucide/svelte/icons/circle-check'
  import Trash2 from '@lucide/svelte/icons/trash-2'
  import { aiBadge } from './InfoCard.svelte'
  import KnownBar from './KnownBar.svelte'

  interface Props {
    title: string
    excerpt: string
    /** Missing for a text that is not saved. */
    saved?: ReaderDto.SavedText
    /** It was opened last. */
    isCurrent: boolean
    /** Said before the other facts, such as "Today's text". */
    label?: string
    /** Set while several texts are being selected; a tap then calls `onOpen` too. */
    isSelected?: boolean
    onOpen: () => void
    /** For the text of the day, which disappears otherwise. */
    onKeep?: () => void
    onDelete?: () => void
  }
  let {
    title,
    excerpt,
    saved,
    isCurrent,
    label,
    isSelected,
    onOpen,
    onKeep,
    onDelete,
  }: Props = $props()

  const share = $derived(saved && withShare(saved.amounts))
  const added = $derived(saved && addedAt(saved))
  const facts = $derived(
    [
      label,
      share?.total && `${share.percent}% known`,
      saved?.level && describeLevel(saved.level),
      added ? shortDate(added) : 'Not saved',
    ].filter(Boolean),
  )
</script>

<div
  class={[
    'card preset-tonal mb-2 flex items-start rounded-lg',
    'transition-colors duration-150 motion-reduce:transition-none',
    (isSelected ?? isCurrent) && 'ring-2 ring-primary-500 ring-inset',
  ]}
>
  <button
    type="button"
    class={['min-w-0 flex-1 py-2 pl-3 text-left', !onDelete && 'pr-3']}
    aria-current={isCurrent || undefined}
    aria-pressed={isSelected}
    onclick={onOpen}
  >
    <span class="flex items-center gap-1.5">
      {#if saved?.origin === 'ai'}{@render aiBadge()}{/if}
      <span class="min-w-0 flex-1 truncate text-lg" lang="zh">{title}</span>
    </span>
    {#if excerpt}
      <span class="block truncate text-sm opacity-70" lang="zh">{excerpt}</span>
    {/if}
    {#if share?.total}
      <span class="my-1.5 block">
        <KnownBar {...share} />
      </span>
    {/if}
    <span class="flex flex-wrap items-center gap-x-1 text-sm opacity-70">
      {facts.join(' · ')}
      {#if saved?.isFinished}
        <span class="flex items-center gap-1">
          · <Check class="size-3.5" /> Finished
        </span>
      {/if}
    </span>
  </button>
  {#if isSelected !== undefined}
    {const Mark = $derived(isSelected ? CircleCheck : Circle)}
    <span
      class="pointer-events-none flex size-11 shrink-0 items-center justify-center"
    >
      <Mark class={['size-5', !isSelected && 'opacity-60']} />
    </span>
  {/if}
  {#if onKeep}
    <button
      type="button"
      class="h-11 shrink-0 px-2 text-sm text-primary-400"
      onclick={onKeep}
    >
      Keep
    </button>
  {/if}
  {#if onDelete}
    <button
      type="button"
      class="btn-icon size-11 shrink-0 opacity-60"
      aria-label={`Delete ${title.slice(0, 20)}`}
      title="Delete"
      aria-haspopup="dialog"
      onclick={onDelete}
    >
      <Trash2 class="size-4" />
    </button>
  {/if}
</div>
