<!-- How well a word is known in each direction, at a glance; a tap shows the details and turns skills on or off. -->
<script lang="ts">
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { DIRECTIONS, SKILLS, type Skill } from '@/lib/flashcard/directions'
  import { knowledgeLevel, LEVEL_NAMES } from '@/lib/flashcard/knowledge'
  import { CARD_SKILL_ICONS } from '@/lib/flashcard/skill-icons'
  import { skillsTurnedOn, toggleSkill } from '@/lib/flashcard/skills'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import { Popover } from '@skeletonlabs/skeleton-svelte'
  import CardIcon from './CardIcon.svelte'
  import KnowledgeMeter from './KnowledgeMeter.svelte'
  import LazyPopup from './LazyPopup.svelte'
  import SkillDetails from './SkillDetails.svelte'

  interface Props {
    flashcard: FlashcardDto.Output.Get
    onChanged?: (flashcard: FlashcardDto.Output.Get) => void
    class?: string
  }
  let { flashcard, onChanged, class: className }: Props = $props()

  let isOpen = false
  /** Reported when the popover closes: in the scheduled view the card may move away. */
  let changed = $state.raw<FlashcardDto.Output.Get | null>(null)
  /** Shown while it is being saved. */
  let wanted = $state.raw<Skill[] | null>(null)
  let saving: Promise<void> = Promise.resolve()

  const card = $derived(changed ?? flashcard)
  const skillsOn = $derived(wanted ?? skillsTurnedOn(card.directions))

  const skills = $derived(
    SKILLS.map(({ name, directions }) => ({
      name,
      icon: CARD_SKILL_ICONS[name],
      answers: directions.flatMap((direction) => {
        const data = card.directions.find((d) => d.direction === direction)
        if (!data || !skillsOn.includes(name)) return []
        return { ...DIRECTIONS[direction], level: knowledgeLevel(data) }
      }),
    })),
  )
  const summary = $derived(
    !skillsOn.length
      ? 'Excluded from review'
      : skills
          .map(({ name, answers }) => {
            const levels = answers.map(
              (a) => `${a.answer.name} ${LEVEL_NAMES[a.level]}`,
            )
            return `${name}: ${levels.join(', ') || 'turned off'}`
          })
          .join('. '),
  )

  function choose(skills: Skill[]) {
    wanted = skills
    saving = saving.then(async () => {
      if (wanted !== skills) return // a later tap includes this one
      const saved = await FlashcardsApi.setSkills(card.id, skills).catch(
        () => null,
      )
      if (saved) changed = saved
      if (wanted === skills) wanted = null
      if (!isOpen) report()
    })
  }

  function report() {
    const updated = changed
    if (updated) onChanged?.(updated)
    changed = null
  }
</script>

<LazyPopup
  kind="popover"
  placement="top"
  onOpenChange={(open) => {
    isOpen = open
    if (!open) report()
  }}
  class={[
    'flex h-11 items-center gap-x-1 rounded-lg px-2 text-xs hover:bg-surface-500/10',
    className,
  ]}
  aria-label={`How well you know it, and skills. ${summary}`}
>
  {#snippet trigger()}
    {#if !skillsOn.length}
      <span
        class="flex h-7 items-center gap-1.5 rounded-md bg-surface-500/10 px-2 opacity-70"
      >
        <CardIcon name="calendar-off" class="size-3.5" />
        Excluded
      </span>
    {/if}
    {#each skillsOn.length ? skills : [] as { name, icon, answers } (name)}
      <span
        class={[
          'relative flex h-7 items-center gap-1 rounded-md bg-surface-500/10 px-1',
          !answers.length && 'opacity-50',
        ]}
      >
        <CardIcon
          name={icon}
          class={['size-3.5', answers.length && 'text-secondary-400']}
        />
        {#if !answers.length}
          <!-- crossed out: turned off -->
          <span
            class="absolute inset-x-0.5 top-1/2 h-px -rotate-45 bg-current"
            aria-hidden="true"
          ></span>
        {/if}
        {#each answers as { answer, level } (answer.name)}
          <span class="flex w-4 flex-col items-center gap-0.5">
            <span class="leading-4">{answer.symbol}</span>
            <KnowledgeMeter {level} />
          </span>
        {/each}
      </span>
    {/each}
  {/snippet}

  <Popover.Content
    class="animate-rise-in grid w-[min(22rem,calc(100vw-1rem))] gap-3 rounded-xl border border-surface-300-700 bg-surface-50-950 p-3 text-sm shadow-lg"
  >
    <SkillDetails
      flashcard={card}
      {skillsOn}
      onToggle={(skill) => choose(toggleSkill(skillsOn, skill))}
      onChoose={choose}
    />
  </Popover.Content>
</LazyPopup>
