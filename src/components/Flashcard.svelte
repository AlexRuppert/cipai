<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import type { FlashcardDirectionsDto } from '@/server/api/fsrs/fsrs.schema'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import PhraseCard from './PhraseCard.svelte'
  import TagsPicker from './TagsPicker.svelte'
  import type { TagCreateInput } from './TagsPicker.svelte'
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { TagsApi } from '@/lib/api/tags'
  import { format, differenceInDays } from 'date-fns'
  import {
    AudioLines,
    BookOpenText,
    CalendarFold,
    CalendarPlus,
    Speech,
  } from '@lucide/svelte'
  import { Popover, Portal } from '@skeletonlabs/skeleton-svelte'

  interface Props extends CustomElement {
    flashcard: FlashcardDto.Output.Get

    onPhraseClick?: (flashcard: FlashcardDto.Output.Get) => void
  }

  let {
    flashcard,

    onPhraseClick,
    class: className,
    ...rest
  }: Props = $props()

  const hanzi_to_meaning = $derived(
    flashcard.directions.find(
      (d) => d.direction === ('hanzi_to_meaning' as const),
    ),
  )
  const meaning_to_hanzi = $derived(
    flashcard.directions.find(
      (d) => d.direction === ('meaning_to_hanzi' as const),
    ),
  )

  const hanzi_to_pinyin = $derived(
    flashcard.directions.find(
      (d) => d.direction === ('hanzi_to_pinyin' as const),
    ),
  )

  const pinyin_to_meaning = $derived(
    flashcard.directions.find(
      (d) => d.direction === ('pinyin_to_meaning' as const),
    ),
  )

  const meaning_to_pinyin = $derived(
    flashcard.directions.find(
      (d) => d.direction === ('meaning_to_pinyin' as const),
    ),
  )

  async function handleAssignTags(
    flashcardId: number,
    tags: TagDto.Output.Get[],
  ) {
    await FlashcardsApi.assignTags(
      flashcardId,
      tags.map((tag) => tag.id),
    )
  }

  async function handleRemoveTags(
    flashcardId: number,
    tags: TagDto.Output.Get[],
  ) {
    await FlashcardsApi.removeTags(
      flashcardId,
      tags.map((tag) => tag.id),
    )
  }

  async function handleCreateTags(tagInputs: TagCreateInput[]) {
    const createdTags = await Promise.all(
      tagInputs.map((input) => TagsApi.create(input)),
    )
    const validTags = createdTags.filter(
      (tag): tag is TagDto.Output.Get => tag !== null,
    )
    await handleAssignTags(flashcard.id, validTags)
    return validTags
  }

  function dueInDays(dueDate: Date = new Date()): number {
    const now = new Date()
    const diffTime = differenceInDays(dueDate, now)
    return diffTime
  }
</script>

{#snippet directionIcon(left: string, right: string, rootClass: string = '')}
  {@const scaledown = 'transform scale-x-60 scale-y-80'}
  {@const scaleup = 'transform scale-x-80 scale-y-110'}
  <div
    class={[
      'flex place-items-center place-content-between font-mono tracking-tighter text-sm  h-[1em]',
      rootClass,
    ]}
  >
    <span
      class={[
        'w-[.8em]',
        left == '大' ? scaledown + ' translate-x-[-.2em]' : scaleup,
      ]}
    >
      {left}
    </span>
    <span class="transform scale-x-80">›</span>
    <span
      class={[
        'w-[.8em] text-end',
        right == '大' ? scaledown + ' translate-x-[.1em]' : scaleup,
      ]}
    >
      {right}
    </span>
  </div>
{/snippet}

{#snippet hanzi_to_meaning_icon()}
  {@render directionIcon(
    '大',
    'M',
    'rounded-sm px-[3px] py-[2px] ring-1 text-secondary-200 bg-secondary-500/15 ring-secondary-400/30',
  )}
{/snippet}
{#snippet hanzi_to_pinyin_icon()}
  {@render directionIcon(
    '大',
    'à',
    'rounded-sm px-[3px] py-[2px] ring-1 text-secondary-200 bg-secondary-500/15 ring-secondary-400/30',
  )}
{/snippet}
{#snippet pinyin_to_meaning_icon()}
  {@render directionIcon(
    'à',
    'M',
    'rounded-sm px-[3px] py-[2px] ring-1 text-secondary-200 bg-secondary-500/15 ring-secondary-400/30',
  )}
{/snippet}
{#snippet meaning_to_hanzi_icon()}
  {@render directionIcon(
    'M',
    '大',
    'rounded-sm px-[3px] py-[2px] ring-1 text-secondary-200 bg-secondary-500/15 ring-secondary-400/30',
  )}
{/snippet}
{#snippet meaning_to_pinyin_icon()}
  {@render directionIcon(
    'M',
    'à',
    'rounded-sm px-[3px] py-[2px] ring-1 text-secondary-200 bg-secondary-500/15 ring-secondary-400/30',
  )}
{/snippet}

{#snippet directionItem(
  data: FlashcardDirectionsDto.Output.Get | undefined,
  icon: Snippet,
  label: string,
)}
  {#if data?.isActive}
    <Popover positioning={{ placement: 'top' }}>
      <Popover.Trigger
        class="flex place-items-center gap-2 rounded-sm px-1 py-0.5 hover:bg-surface-500/10"
      >
        {@render icon()}
        <span class="text-sm">{dueInDays(data.due)}d</span>
      </Popover.Trigger>
      <Portal>
        <Popover.Positioner>
          <Popover.Content
            class="z-50 rounded-md border border-surface-300-700 bg-surface-50-950 p-3 shadow-lg grid gap-1 text-sm"
          >
            <p class="font-medium">{label}</p>
            <div class="flex justify-between gap-4">
              <span class="opacity-70">Due date</span>
              <span>{format(data.due, 'PPP')}</span>
            </div>
            <div class="flex justify-between gap-4">
              <span class="opacity-70">Due in</span>
              <span>{dueInDays(data.due)} days</span>
            </div>
            <div class="flex justify-between gap-4">
              <span class="opacity-70">State</span>
              <span>{data.state}</span>
            </div>
            <div class="flex justify-between gap-4">
              <span class="opacity-70">Stability</span>
              <span>{data.stability.toFixed(2)}</span>
            </div>
            <div class="flex justify-between gap-4">
              <span class="opacity-70">Difficulty</span>
              <span>{data.difficulty.toFixed(2)}</span>
            </div>
            <div class="flex justify-between gap-4">
              <span class="opacity-70">Reps / Lapses</span>
              <span>{data.reps} / {data.lapses}</span>
            </div>
            {#if data.lastReview}
              <div class="flex justify-between gap-4">
                <span class="opacity-70">Last review</span>
                <span>{format(data.lastReview, 'PPP')}</span>
              </div>
            {/if}
            <Popover.Arrow
              class="[--arrow-size:--spacing(2)] [--arrow-background:var(--color-surface-50-950)]"
            >
              <Popover.ArrowTip />
            </Popover.Arrow>
          </Popover.Content>
        </Popover.Positioner>
      </Portal>
    </Popover>
  {/if}
{/snippet}

{#snippet directionGroup(icon: Snippet, label: string, children: Snippet)}
  <div class="grid grid-cols-[4rem_1fr] place-items-center gap-4 grow px-1">
    <div
      class="flex justify-self-start gap-1 uppercase tracking-tight text-xs text-secondary-600 font-medium"
    >
      {@render icon()}{label}
    </div>
    <div class="flex justify-self-start gap-4 flex-wrap *:w-20">
      {@render children()}
    </div>
  </div>
{/snippet}

<div
  class={[
    'card preset-tonal rounded-lg overflow-hidden flex flex-col gap-2',
    className,
  ]}
  {...rest}
>
  <div
    class="flex items-center justify-start px-2 pt-2 font-thin tracking-wide text-xs gap-1"
  >
    <CalendarPlus class="size-3.5" />
    <span>{format(flashcard.createdAt, 'yyyy-MM-dd')}</span>
  </div>
  <PhraseCard
    phrase={flashcard.phrase}
    class="p-2"
    enableAddToLibrary={false}
    onclick={() => {
      onPhraseClick?.(flashcard)
    }}
  ></PhraseCard>
  <div class="flex flex-col sm:flex-row p-1 gap-2">
    <div class="grid grid-cols-1 gap-1 sm:min-w-80">
      {#snippet bookIcon()}
        <BookOpenText class="size-4"></BookOpenText>
      {/snippet}
      {#snippet audioIcon()}
        <AudioLines class="size-4"></AudioLines>
      {/snippet}
      {#snippet speechIcon()}
        <Speech class="size-4"></Speech>
      {/snippet}

      {#snippet readItems()}
        {@render directionItem(
          hanzi_to_meaning,
          hanzi_to_meaning_icon,
          'Hanzi → Meaning',
        )}
        {@render directionItem(
          hanzi_to_pinyin,
          hanzi_to_pinyin_icon,
          'Hanzi → Pinyin',
        )}
      {/snippet}
      {@render directionGroup(bookIcon, 'Read', readItems)}

      {#snippet speakItems()}
        {@render directionItem(
          meaning_to_hanzi,
          meaning_to_hanzi_icon,
          'Meaning → Hanzi',
        )}
        {@render directionItem(
          meaning_to_pinyin,
          meaning_to_pinyin_icon,
          'Meaning → Pinyin',
        )}
      {/snippet}
      {@render directionGroup(speechIcon, 'Speak', speakItems)}

      {#snippet listenItems()}
        {@render directionItem(
          pinyin_to_meaning,
          pinyin_to_meaning_icon,
          'Pinyin → Meaning',
        )}
      {/snippet}
      {@render directionGroup(audioIcon, 'Listen', listenItems)}
    </div>
    <TagsPicker
      class=""
      tags={flashcard.tags}
      editable
      onAssignTags={async (tags) => handleAssignTags(flashcard.id, tags)}
      onRemoveTags={async (tags) => handleRemoveTags(flashcard.id, tags)}
      onCreateTags={async (tagInputs) => handleCreateTags(tagInputs)}
    />
  </div>
</div>
