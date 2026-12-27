<!-- What the next round of mixed practice should be like. Everything is chosen already. -->
<script lang="ts">
  import { TagsApi } from '@/lib/api/tags'
  import { THEMES } from '@/lib/mixed-practice/plan'
  import {
    Difficulties,
    DIFFICULTY_LABELS,
    FORMAT_LABELS,
    QuestionKinds,
    RoundSources,
    switchFormat,
    type MixedWishes,
  } from '@/lib/mixed-practice/wishes'
  import { MAX_TOPIC_LENGTH, SOURCE_LABELS } from '@/lib/reader/text-wishes'
  import { shuffle } from '@/lib/training/certainty'
  import type { TagDto } from '@/server/api/tags/tags.schema'
  import ChipSection from './ChipSection.svelte'
  import FilterChip from './FilterChip.svelte'
  import TagChips from './TagChips.svelte'

  interface Props {
    wishes: Readonly<MixedWishes>
    /** Empty for a surprise. */
    theme: string
    onChange: (patch: Partial<MixedWishes>) => void
    onTheme: (theme: string) => void
  }
  let { wishes, theme, onChange, onTheme }: Props = $props()

  const THEMES_OFFERED = 4
  const themes = shuffle(THEMES).slice(0, THEMES_OFFERED)
  const LENGTHS = [
    { label: 'Full, 9 questions', isShort: false },
    { label: 'Short, 5', isShort: true },
  ]
  const sourceLabels = { ...SOURCE_LABELS, suggested: 'Suggested' }

  let tags = $state.raw<TagDto.Output.Get[] | null>(null)
  const usesTags = $derived(wishes.source === 'tags')
  /** Without those that were deleted since. */
  const tagIds = $derived(
    wishes.tagIds.filter((id) => !tags || tags.some((tag) => tag.id === id)),
  )

  async function loadTags() {
    tags = await TagsApi.load()
  }

  $effect(() => {
    if (usesTags) loadTags()
  })
</script>

<div class="grid grid-cols-[minmax(0,1fr)] gap-2">
  <ChipSection title="Difficulty">
    {#each Difficulties as difficulty (difficulty)}
      <FilterChip
        isOn={wishes.difficulty === difficulty}
        onclick={() => onChange({ difficulty })}
      >
        {DIFFICULTY_LABELS[difficulty]}
      </FilterChip>
    {/each}
  </ChipSection>
  <ChipSection title="Words">
    {#each RoundSources as source (source)}
      <FilterChip
        isOn={wishes.source === source}
        onclick={() => onChange({ source })}
      >
        {sourceLabels[source]}
      </FilterChip>
    {/each}
  </ChipSection>
  {#if usesTags && tags}
    <div class="animate-rise-in">
      <ChipSection title="Any of these tags">
        <TagChips
          {tags}
          chosen={tagIds}
          onChange={(chosen) => onChange({ tagIds: chosen })}
        />
      </ChipSection>
    </div>
  {/if}
  <ChipSection title="Length">
    {#each LENGTHS as { label, isShort } (label)}
      <FilterChip
        isOn={wishes.isShort === isShort}
        onclick={() => onChange({ isShort })}
      >
        {label}
      </FilterChip>
    {/each}
  </ChipSection>
  <ChipSection title="Formats">
    {#each QuestionKinds as kind (kind)}
      <FilterChip
        isOn={wishes.formats.includes(kind)}
        onclick={() =>
          onChange({ formats: switchFormat(wishes.formats, kind) })}
      >
        {FORMAT_LABELS[kind]}
      </FilterChip>
    {/each}
  </ChipSection>
  <ChipSection title="Theme">
    <input
      value={theme}
      oninput={(event) => onTheme(event.currentTarget.value)}
      class="input h-11 w-full text-base"
      type="text"
      maxlength={MAX_TOPIC_LENGTH}
      aria-label="Theme (optional)"
      placeholder="Theme, or empty for a surprise"
      autocomplete="off"
    />
    {#each themes as suggestion (suggestion)}
      {const isOn = $derived(theme === suggestion)}
      <FilterChip {isOn} onclick={() => onTheme(isOn ? '' : suggestion)}>
        {suggestion}
      </FilterChip>
    {/each}
  </ChipSection>
</div>
