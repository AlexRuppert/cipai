<!-- How well a word is known in each direction, at a glance; a tap shows the details. -->
<script lang="ts">
  import { DIRECTIONS, isLocked, SKILLS } from '@/lib/flashcard/directions'
  import {
    dueLabel,
    knowledgeLevel,
    LEVEL_NAMES,
  } from '@/lib/flashcard/knowledge'
  import { SKILL_ICONS } from '@/lib/flashcard/skill-icons'
  import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
  import { Popover, Portal } from '@skeletonlabs/skeleton-svelte'
  import { format } from 'date-fns'

  interface Props {
    flashcard: FlashcardDto.Output.Get
    class?: string
  }
  let { flashcard, class: className }: Props = $props()

  const LEVEL_COLORS = [
    '',
    'bg-rose-400',
    'bg-amber-400',
    'bg-lime-400',
    'bg-emerald-400',
  ]

  const skills = $derived(
    SKILLS.map(({ name, directions }) => ({
      name,
      icon: SKILL_ICONS[name],
      answers: directions.flatMap((direction) => {
        const data = flashcard.directions.find((d) => d.direction === direction)
        if (!data?.isActive) return []
        const level = knowledgeLevel(data)
        return [
          {
            ...DIRECTIONS[direction],
            data,
            level,
            levelName: LEVEL_NAMES[level],
            isLocked: isLocked(data, flashcard.directions),
          },
        ]
      }),
    })).filter((skill) => skill.answers.length > 0),
  )
  const summary = $derived(
    skills
      .map(({ name, answers }) => {
        const levels = answers.map((a) => `${a.answer.name} ${a.levelName}`)
        return `${name}: ${levels.join(', ')}`
      })
      .join('. '),
  )
</script>

<!-- One bar of 16px, filled in steps of 4px, so that it looks the same everywhere. -->
{#snippet meter(level: number)}
  <span
    class="block h-1 w-4 overflow-hidden rounded-full bg-surface-500/40"
    aria-hidden="true"
  >
    <span
      class={['block h-full', LEVEL_COLORS[level]]}
      style:width={`${level * 4}px`}
    ></span>
  </span>
{/snippet}

<Popover positioning={{ placement: 'top' }}>
  <Popover.Trigger
    class={[
      'flex h-10 items-center gap-x-1 rounded-lg px-2 text-xs hover:bg-surface-500/10',
      className,
    ]}
    aria-label={`How well you know it. ${summary}`}
  >
    {#each skills as { name, icon: Icon, answers } (name)}
      <span
        class="flex h-7 items-center gap-1 rounded-md bg-surface-500/10 px-1"
      >
        <Icon class="size-3.5 text-secondary-400" />
        {#each answers as { answer, level } (answer.name)}
          <span class="flex w-4 flex-col items-center gap-0.5">
            <span class="leading-4">{answer.symbol}</span>
            {@render meter(level)}
          </span>
        {/each}
      </span>
    {/each}
  </Popover.Trigger>
  <Popover.Context>
    {#snippet children(api)}
      {#if api().open}
        <Portal>
          <Popover.Positioner>
            <Popover.Content
              class="animate-rise-in z-50 grid max-h-[70svh] w-[min(22rem,calc(100vw-1rem))] gap-3 overflow-y-auto rounded-xl border border-surface-300-700 bg-surface-50-950 p-3 text-sm shadow-lg"
            >
              {#each skills as { name, icon: Icon, answers } (name)}
                <div class="grid gap-1.5">
                  <p class="flex items-center gap-1.5 font-medium">
                    <Icon class="size-4 opacity-60" />
                    {name}
                  </p>
                  {#each answers as { prompt, answer, data, level, levelName, isLocked } (answer.name)}
                    <div class="grid grid-cols-[1fr_auto] gap-x-3 pl-5.5">
                      <span>{prompt.name} → {answer.name}</span>
                      <span class="flex items-center gap-1.5">
                        {levelName}
                        {@render meter(level)}
                      </span>
                      <span class="col-span-2 text-xs opacity-60">
                        {#if isLocked}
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
              {/each}
              <p
                class="border-t border-surface-300-700 pt-2 text-xs opacity-60"
              >
                Added {format(flashcard.createdAt, 'd MMM yyyy')}
              </p>
            </Popover.Content>
          </Popover.Positioner>
        </Portal>
      {/if}
    {/snippet}
  </Popover.Context>
</Popover>
