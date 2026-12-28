<!-- Every direction of a card with its schedule, a switch for each skill and one for all. -->
<script lang="ts">
  import {
    DIRECTIONS,
    isLocked,
    SKILLS,
    type Skill,
  } from '@/lib/flashcard/directions'
  import {
    dueLabel,
    knowledgeLevel,
    LEVEL_NAMES,
  } from '@/lib/flashcard/knowledge'
  import { SKILL_ICONS } from '@/lib/flashcard/skill-icons'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import { userSettings } from '@/stores/user-settings'
  import CalendarOff from '@lucide/svelte/icons/calendar-off'
  import CalendarPlus from '@lucide/svelte/icons/calendar-plus'
  import { format } from 'date-fns'
  import KnowledgeMeter from './KnowledgeMeter.svelte'

  interface Props {
    flashcard: FlashcardDto.Output.Get
    skillsOn: Skill[]
    /** Without this and `onChoose`, the skills are only shown. */
    onToggle?: (skill: Skill) => void
    /** Turns on exactly these. */
    onChoose?: (skills: Skill[]) => void
  }
  let { flashcard, skillsOn, onToggle, onChoose }: Props = $props()

  const answersOf = (skill: (typeof SKILLS)[number]) =>
    flashcard.directions.filter((d) => skill.directions.includes(d.direction))
</script>

{#if !skillsOn.length}
  <div class="grid gap-2">
    <p>
      <span class="font-medium">Excluded from review.</span>
      It stays in your library, and what you learned is kept.
    </p>
    {#if onChoose}
      <button
        type="button"
        class="btn preset-tonal-primary h-11 text-sm"
        onclick={() => onChoose(userSettings.value.newWordSkills)}
      >
        <CalendarPlus class="size-4" />
        Include in review
      </button>
    {/if}
  </div>
{/if}
{#each SKILLS as skill (skill.name)}
  {const Icon = $derived(SKILL_ICONS[skill.name])}
  {const isOn = $derived(skillsOn.includes(skill.name))}
  <div>
    <label class="flex h-11 items-center gap-1.5 font-medium">
      <Icon class="size-4 opacity-60" />
      <span class={['grow', !isOn && 'opacity-60']}>
        {skill.name}{isOn ? '' : ': off'}
      </span>
      {#if onToggle}
        <input
          class="checkbox"
          type="checkbox"
          aria-label={`Ask ${skill.name}`}
          checked={isOn}
          onchange={() => onToggle(skill.name)}
        />
      {/if}
    </label>
    {#if isOn}
      <div class="grid gap-1.5">
        {#each answersOf(skill) as data (data.direction)}
          {const { prompt, answer } = $derived(DIRECTIONS[data.direction])}
          {const level = $derived(knowledgeLevel(data))}
          <div class="grid grid-cols-[1fr_auto] gap-x-3 pl-5.5">
            <span>{prompt.name} → {answer.name}</span>
            <span class="flex items-center gap-1.5">
              {LEVEL_NAMES[level]}
              <KnowledgeMeter {level} />
            </span>
            <span class="col-span-2 text-xs opacity-60">
              {#if isLocked(data, flashcard.directions)}
                Starts once Read is learned
              {:else}
                {dueLabel(data.due)}{#if data.due > new Date()},
                  {format(data.due, 'd MMM yyyy')}{/if}
              {/if}
            </span>
            {#if data.reps > 0}
              <span class="col-span-2 text-xs opacity-60">
                {data.reps} reviewed, {data.lapses} forgotten · stability
                {data.stability.toFixed(1)} · difficulty
                {data.difficulty.toFixed(1)}
              </span>
            {/if}
          </div>
        {/each}
      </div>
    {:else if skillsOn.length && answersOf(skill).some(({ reps }) => reps > 0)}
      <p class="pl-5.5 text-xs opacity-60">What you learned is kept.</p>
    {/if}
  </div>
{/each}
{#if onChoose && skillsOn.length}
  <button
    type="button"
    class="btn preset-tonal h-11 text-sm"
    onclick={() => onChoose([])}
  >
    <CalendarOff class="size-4" />
    Exclude from review
  </button>
{/if}
<p class="border-t border-surface-300-700 pt-2 text-xs opacity-60">
  Added {format(flashcard.createdAt, 'd MMM yyyy')}
</p>
