<!-- One text in the list, with how hard it is for the user. -->
<script lang="ts">
  import { describeLevel, withShare } from '@/lib/reader/reading'
  import { addedAt } from '@/lib/reader/text-filter'
  import type { ReaderDto } from '@/server/api/reader/reader.schema'
  import { Trash2 } from '@lucide/svelte'
  import { format, isThisYear } from 'date-fns'
  import KnownBar from './KnownBar.svelte'

  interface Props {
    title: string
    excerpt: string
    /** Missing for a text that is not saved. */
    saved?: ReaderDto.SavedText
    /** It was opened last. */
    isCurrent: boolean
    onOpen: () => void
    onDelete?: () => void
  }
  let { title, excerpt, saved, isCurrent, onOpen, onDelete }: Props = $props()

  const share = $derived(saved && withShare(saved.amounts))
  const added = $derived(saved && addedAt(saved))
  const facts = $derived(
    [
      share?.total && `${share.percent}% known`,
      saved?.level && describeLevel(saved.level),
      added
        ? format(added, isThisYear(added) ? 'd MMM' : 'd MMM yyyy')
        : 'Not saved',
    ].filter(Boolean),
  )
</script>

<li
  class={[
    'card preset-tonal mb-2 flex items-start rounded-lg',
    isCurrent && 'ring-2 ring-primary-500 ring-inset',
  ]}
>
  <button
    type="button"
    class={['min-w-0 flex-1 py-2 pl-3 text-left', !onDelete && 'pr-3']}
    aria-current={isCurrent || undefined}
    onclick={onOpen}
  >
    <span class="block truncate text-lg" lang="zh">{title}</span>
    {#if excerpt}
      <span class="block truncate text-sm opacity-70" lang="zh">{excerpt}</span>
    {/if}
    {#if share?.total}
      <span class="my-1.5 block">
        <KnownBar {...share} />
      </span>
    {/if}
    <span class="block text-sm opacity-70">{facts.join(' · ')}</span>
  </button>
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
</li>
