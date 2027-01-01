<!-- All about a grammar point except its title, for its screen and for the sheet over other screens. -->
<script lang="ts">
  import {
    neededWords,
    readWords,
    shownChinese,
    type CatalogueEntry,
    type GrammarPoint,
  } from '@/lib/grammar/grammar'
  import { entryOf, isWritten } from '@/lib/grammar/catalogue'
  import { GrammarWords } from '@/lib/grammar/grammar-words.svelte'
  import {
    grammarStates,
    loadGrammarStates,
    startTextWith,
  } from '@/stores/grammar'
  import { practiceMeasureWords } from '@/stores/links'
  import Bot from '@lucide/svelte/icons/bot'
  import Check from '@lucide/svelte/icons/check'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import Dumbbell from '@lucide/svelte/icons/dumbbell'
  import Lightbulb from '@lucide/svelte/icons/lightbulb'
  import X from '@lucide/svelte/icons/x'
  import { prefersReducedMotion } from 'svelte/motion'
  import ActionButton from './ActionButton.svelte'
  import GrammarNeededWords from './GrammarNeededWords.svelte'
  import GrammarOwnSentences from './GrammarOwnSentences.svelte'
  import GrammarPattern from './GrammarPattern.svelte'
  import GrammarSection, {
    GRAMMAR_SECTIONS,
    type GrammarSectionName,
  } from './GrammarSection.svelte'
  import GrammarSentence from './GrammarSentence.svelte'
  import GrammarStateButtons from './GrammarStateButtons.svelte'
  import GrammarText from './GrammarText.svelte'
  import { aiBadge } from './InfoCard.svelte'

  interface Props {
    /** Must stay the same: use `{#key}` for another point. */
    point: GrammarPoint
    entry: CatalogueEntry
    /** Another point was chosen. */
    onOpen: (id: string) => void
  }
  let { point, entry, onOpen }: Props = $props()

  const { marked } = $derived(point)
  const words = $derived(loadWords(point))
  let root = $state<HTMLElement>()

  if (!grammarStates.value) loadGrammarStates()

  const sections = $derived(
    (Object.keys(GRAMMAR_SECTIONS) as GrammarSectionName[]).filter(
      (name) =>
        (name !== 'mistakes' || point.mistakes.length) &&
        (name !== 'similar' || point.compare?.length),
    ),
  )

  /** Looks only in here, because the sheet may cover the screen of another point. */
  const show = (name: GrammarSectionName) =>
    root?.querySelector(`[data-section=${name}]`)?.scrollIntoView({
      behavior: prefersReducedMotion.current ? 'auto' : 'smooth',
    })

  function loadWords(point: GrammarPoint) {
    const words = new GrammarWords()
    words.load(
      shownChinese(point).flatMap((zh) => readWords(point.marked[zh] ?? zh)),
    )
    return words
  }
</script>

<div bind:this={root}>
  <div class="flex items-center gap-2 pb-2">
    <p class="min-w-0 flex-1 text-lg">
      <GrammarPattern pattern={entry.pattern} />
    </p>
    <GrammarStateButtons {entry} />
  </div>

  <nav
    class="sticky top-0 z-10 -mx-3 flex border-b border-surface-300-700 bg-surface-50-950/92 px-1 backdrop-blur-md"
    aria-label="Parts of this point"
  >
    {#each sections as name (name)}
      {const { title, icon: Icon, text } = GRAMMAR_SECTIONS[name]}
      <button
        type="button"
        class={[
          'flex h-13 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs',
          text,
        ]}
        onclick={() => show(name)}
      >
        <Icon class="size-4" />
        {title}
      </button>
    {/each}
  </nav>

  <div class="animate-rise-in grid grid-cols-[minmax(0,1fr)] gap-4 pt-3">
    {#snippet practice()}
      <ActionButton
        label="Practice measure words"
        onclick={practiceMeasureWords}
      >
        <Dumbbell class="size-4" />
        Practice
      </ActionButton>
    {/snippet}
    <GrammarSection
      name="meaning"
      action={point.id === 'measure-words' ? practice : undefined}
    >
      <p class="font-medium">
        <GrammarText text={point.summary} {marked} {words} />
      </p>
      <p>
        <GrammarText text={point.explanation} {marked} {words} end={aiBadge} />
      </p>
    </GrammarSection>

    <GrammarSection name="examples">
      {#snippet action()}
        <ActionButton
          label="Write a text with this grammar with AI"
          onclick={() => startTextWith(point.id)}
        >
          <Bot class="size-4" />
          Write a text
        </ActionButton>
      {/snippet}
      <ul class="divide-y divide-surface-300-700">
        {#each point.examples as { zh, en } (zh)}
          <li class="py-2">
            <GrammarSentence
              marked={marked[zh] ?? zh}
              {words}
              translation={en}
            />
          </li>
        {/each}
      </ul>
      <GrammarOwnSentences {point} />
    </GrammarSection>

    <GrammarNeededWords needed={neededWords(point)} {words} />

    {#if point.mistakes.length}<GrammarSection name="mistakes">
        <ul class="divide-y divide-surface-300-700">
          {#each point.mistakes as { wrong, right, en, why } (wrong)}
            <li class="py-2">
              <div class="flex gap-2">
                <X
                  class="mt-2 size-5 shrink-0 text-error-400"
                  aria-label="Wrong"
                />
                <div class="min-w-0 flex-1 opacity-80">
                  <GrammarSentence
                    marked={marked[wrong] ?? wrong}
                    {words}
                    isWrong
                  />
                </div>
              </div>
              <div class="flex gap-2">
                <Check
                  class="mt-2 size-5 shrink-0 text-success-500"
                  aria-label="Right"
                />
                <div class="min-w-0 flex-1">
                  <GrammarSentence
                    marked={marked[right] ?? right}
                    {words}
                    translation={en}
                  />
                </div>
              </div>
              <div class="flex gap-2 pt-2">
                <Lightbulb
                  class="mt-1 size-5 shrink-0 text-orange-200"
                  aria-label="Why"
                />
                <p class="min-w-0 flex-1">
                  <GrammarText text={why} {marked} {words} />
                </p>
              </div>
            </li>
          {/each}
        </ul>
      </GrammarSection>{/if}

    {#if point.compare?.length}
      <GrammarSection name="similar">
        <ul class="divide-y divide-surface-300-700">
          {#each point.compare as { id, difference } (id)}
            <li class="py-1">
              {#if isWritten(id)}
                <button
                  type="button"
                  class="flex min-h-11 w-full items-center text-left text-primary-300"
                  onclick={() => onOpen(id)}
                >
                  <span class="min-w-0 flex-1">{entryOf(id)?.title}</span>
                  <span class="flex w-11 shrink-0 justify-center">
                    <ChevronRight class="size-5 opacity-60" />
                  </span>
                </button>
              {:else}
                <p class="py-2">{entryOf(id)?.title}</p>
              {/if}
              <p>
                <GrammarText text={difference} {marked} {words} />
              </p>
            </li>
          {/each}
        </ul>
      </GrammarSection>
    {/if}
  </div>
</div>
