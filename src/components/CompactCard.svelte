<!-- A card of the library in one row, to select it: a tap anywhere turns it on or off. -->
<script lang="ts">
  import { isExcluded, SKILLS } from '@/lib/flashcard/directions'
  import { knowledgeLevel, LEVEL_NAMES } from '@/lib/flashcard/knowledge'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import { withCorrections } from '@/stores/corrections'
  import CalendarOff from '@lucide/svelte/icons/calendar-off'
  import KnowledgeMeter from './KnowledgeMeter.svelte'
  import SelectMark from './SelectMark.svelte'
  import WordLines from './WordLines.svelte'

  interface Props {
    flashcard: FlashcardDto.Output.Get
    isSelected: boolean
    onToggle: () => void
  }
  let { flashcard, isSelected, onToggle }: Props = $props()

  const MAX_TAGS = 3

  /** The weakest answer of each skill that is turned on. */
  const skills = $derived(
    SKILLS.flatMap(({ name, directions }) => {
      const active = flashcard.directions.filter(
        (d) => d.isActive && directions.includes(d.direction),
      )
      return active.length
        ? { name, level: Math.min(...active.map(knowledgeLevel)) }
        : []
    }),
  )
</script>

<button
  type="button"
  class={[
    'mb-1 flex min-h-14 w-full items-center gap-3 rounded-lg px-3 py-1 transition-colors duration-150 motion-reduce:transition-none',
    isSelected ? 'bg-primary-500/25' : 'bg-surface-500/10',
  ]}
  aria-pressed={isSelected}
  onclick={onToggle}
>
  <SelectMark isOn={isSelected} />
  <WordLines word={withCorrections(flashcard.phrase)} />
  <span class="flex shrink-0 flex-col items-end gap-1.5">
    {#if isExcluded(flashcard.directions)}
      <CalendarOff
        class="size-4 opacity-60"
        aria-label="Excluded from review"
      />
    {:else}
      <span
        class="flex gap-1"
        role="img"
        aria-label={skills
          .map(({ name, level }) => `${name} ${LEVEL_NAMES[level]}`)
          .join(', ')}
      >
        {#each skills as { name, level } (name)}
          <KnowledgeMeter {level} />
        {/each}
      </span>
    {/if}
    {#if flashcard.tags.length}
      <span
        class="flex h-4 items-center gap-1 text-xs"
        role="img"
        aria-label={`Tags: ${flashcard.tags.map(({ name }) => name).join(', ')}`}
      >
        {#each flashcard.tags.slice(0, MAX_TAGS) as { id, emoji, color } (id)}
          {#if emoji}
            {emoji}
          {:else}
            <span class="size-2.5 rounded-full" style:background-color={color}
            ></span>
          {/if}
        {/each}
        {#if flashcard.tags.length > MAX_TAGS}
          +{flashcard.tags.length - MAX_TAGS}
        {/if}
      </span>
    {/if}
  </span>
</button>
