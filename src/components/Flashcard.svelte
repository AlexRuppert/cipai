<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import type { CardDirection } from '@/server/db/schema'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import PhraseCard from './PhraseCard.svelte'
  import RemoveButton from './RemoveButton.svelte'
  import ResetButton from './ResetButton.svelte'
  import TagsPicker from './TagsPicker.svelte'
  import type { TagCreateInput } from './TagsPicker.svelte'
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { TagsApi } from '@/lib/api/tags'
  import {
    DIRECTIONS,
    dueInDays,
    isLocked,
    SKILLS,
  } from '@/lib/flashcard/directions'
  import { format } from 'date-fns'
  import {
    AudioLines,
    BookOpenText,
    CalendarPlus,
    Speech,
  } from '@lucide/svelte'
  import { Popover, Portal } from '@skeletonlabs/skeleton-svelte'

  interface Props extends CustomElement {
    flashcard: FlashcardDto.Output.Get
    onChanged?: (flashcard: FlashcardDto.Output.Get) => void
    onRemoved?: (flashcardId: number) => void
  }

  let {
    flashcard,
    onChanged,
    onRemoved,
    class: className,
    ...rest
  }: Props = $props()

  const SKILL_ICONS = { Read: BookOpenText, Speak: Speech, Listen: AudioLines }

  async function handleAssignTags(
    flashcardId: number,
    tags: TagDto.Output.Get[],
  ) {
    const updated = await FlashcardsApi.assignTags(
      flashcardId,
      tags.map((tag) => tag.id),
    )
    if (updated) onChanged?.(updated)
  }

  async function handleRemoveTags(
    flashcardId: number,
    tags: TagDto.Output.Get[],
  ) {
    const updated = await FlashcardsApi.removeTags(
      flashcardId,
      tags.map((tag) => tag.id),
    )
    if (updated) onChanged?.(updated)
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
</script>

{#snippet directionIcon(left: string, right: string)}
  {const scaledown = 'transform scale-x-60 scale-y-80'}
  {const scaleup = 'transform scale-x-80 scale-y-110'}
  <div
    class="flex place-items-center place-content-between font-mono tracking-tighter text-sm h-[1em] rounded-sm px-[3px] py-[2px] ring-1 text-secondary-200 bg-secondary-500/15 ring-secondary-400/30"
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

{#snippet directionItem(direction: CardDirection)}
  {const data = $derived(
    flashcard.directions.find((d) => d.direction === direction),
  )}
  {const { prompt, answer } = $derived(DIRECTIONS[direction])}
  {const locked = $derived(!!data && isLocked(data, flashcard.directions))}
  {#if data?.isActive}
    <Popover positioning={{ placement: 'top' }}>
      <Popover.Trigger
        class="flex place-items-center gap-2 rounded-sm px-1 py-0.5 hover:bg-surface-500/10"
      >
        {@render directionIcon(prompt.symbol, answer.symbol)}
        <span class="text-sm">{locked ? '–' : `${dueInDays(data.due)}d`}</span>
      </Popover.Trigger>
      <Popover.Context>
        {#snippet children(api)}
          {#if api().open}
            <Portal>
              <Popover.Positioner>
                <Popover.Content
                  class="z-50 rounded-md border border-surface-300-700 bg-surface-50-950 p-3 shadow-lg grid gap-1 text-sm"
                >
                  <p class="font-medium">{prompt.name} → {answer.name}</p>
                  {#if locked}
                    <p class="opacity-70">Starts once Read is learned</p>
                  {:else}
                    <div class="flex justify-between gap-4">
                      <span class="opacity-70">Due date</span>
                      <span>{format(data.due, 'PPP')}</span>
                    </div>
                    <div class="flex justify-between gap-4">
                      <span class="opacity-70">Due in</span>
                      <span>{dueInDays(data.due)} days</span>
                    </div>
                  {/if}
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
          {/if}
        {/snippet}
      </Popover.Context>
    </Popover>
  {/if}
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
    <div class="ml-auto flex">
      {#if flashcard.directions.some((d) => d.reps > 0)}
        <ResetButton {flashcard} onReset={onChanged} />
      {/if}
      <RemoveButton {flashcard} {onRemoved} />
    </div>
  </div>
  <PhraseCard phrase={flashcard.phrase} class="p-2" enableAddToLibrary={false}
  ></PhraseCard>
  <div class="flex flex-col sm:flex-row p-1 gap-2">
    <div class="grid grid-cols-1 gap-1 sm:min-w-80">
      {#each SKILLS as skill (skill.name)}
        {const SkillIcon = $derived(SKILL_ICONS[skill.name])}
        <div
          class="grid grid-cols-[4rem_1fr] place-items-center gap-4 grow px-1"
        >
          <div
            class="flex justify-self-start gap-1 uppercase tracking-tight text-xs text-secondary-600 font-medium"
          >
            <SkillIcon class="size-4" />{skill.name}
          </div>
          <div class="flex justify-self-start gap-4 flex-wrap *:w-20">
            {#each skill.directions as direction (direction)}
              {@render directionItem(direction)}
            {/each}
          </div>
        </div>
      {/each}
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
