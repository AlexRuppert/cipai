<!-- A card of the library in one row. A tap anywhere selects it or, if nothing is being selected, opens it. -->
<script lang="ts">
  import { isExcluded, SKILLS } from '@/lib/flashcard/directions'
  import { knowledgeLevel, LEVEL_NAMES } from '@/lib/flashcard/knowledge'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import { hotkey } from '@/lib/shortcuts'
  import { withCorrections } from '@/stores/corrections'
  import { withExplanation } from '@/stores/explanations'
  import CardIcon from './CardIcon.svelte'
  import KnowledgeMeter from './KnowledgeMeter.svelte'
  import SelectMark from './SelectMark.svelte'
  import WordLines from './WordLines.svelte'

  interface Props {
    flashcard: FlashcardDto.Output.Get
    /** Undefined unless words are being selected. */
    isSelected?: boolean
    onTap: () => void
  }
  let { flashcard, isSelected, onTap }: Props = $props()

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
  aria-expanded={isSelected === undefined ? false : undefined}
  {...hotkey('Enter')}
  onclick={onTap}
>
  {#if isSelected !== undefined}
    <SelectMark isOn={isSelected} />
  {/if}
  <WordLines word={withExplanation(withCorrections(flashcard.phrase))} />
  <span class="flex shrink-0 flex-col items-end gap-1.5">
    {#if isExcluded(flashcard.directions)}
      <CardIcon
        name="calendar-off"
        class="size-4 opacity-60"
        label="Excluded from review"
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
  {#if isSelected === undefined}
    <CardIcon name="chevron-down" class="-mr-1 size-4 shrink-0 opacity-50" />
  {/if}
</button>
