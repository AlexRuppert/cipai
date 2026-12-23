<!-- Every direction of a card with its schedule, and a switch for each skill. -->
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
  import { isLastOn } from '@/lib/flashcard/skills'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import { format } from 'date-fns'
  import KnowledgeMeter from './KnowledgeMeter.svelte'

  interface Props {
    flashcard: FlashcardDto.Output.Get
    skillsOn: Skill[]
    onToggle: (skill: Skill) => void
  }
  let { flashcard, skillsOn, onToggle }: Props = $props()

  const answersOf = (skill: (typeof SKILLS)[number]) =>
    flashcard.directions.filter((d) => skill.directions.includes(d.direction))
</script>

{#each SKILLS as skill (skill.name)}
  {const Icon = $derived(SKILL_ICONS[skill.name])}
  {const isOn = $derived(skillsOn.includes(skill.name))}
  <div>
    <label class="flex h-11 items-center gap-1.5 font-medium">
      <Icon class="size-4 opacity-60" />
      <span class={['grow', !isOn && 'opacity-60']}>
        {skill.name}{isOn ? '' : ': off'}
      </span>
      <input
        class="checkbox"
        type="checkbox"
        aria-label={`Practice ${skill.name}`}
        checked={isOn}
        disabled={isLastOn(skillsOn, skill.name)}
        onchange={() => onToggle(skill.name)}
      />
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
    {:else if answersOf(skill).some(({ reps }) => reps > 0)}
      <p class="pl-5.5 text-xs opacity-60">What you learned is kept.</p>
    {/if}
  </div>
{/each}
<p class="border-t border-surface-300-700 pt-2 text-xs opacity-60">
  {#if skillsOn.length === 1}
    One skill always stays on.
  {/if}
  Added {format(flashcard.createdAt, 'd MMM yyyy')}
</p>
