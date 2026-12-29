<!-- What the next round of mixed practice should be like. Everything is chosen already. -->
<script lang="ts">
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
  import ChipSection from './ChipSection.svelte'
  import FilterChip from './FilterChip.svelte'
  import SearchModeSwitch from './SearchModeSwitch.svelte'
  import TagChoice from './TagChoice.svelte'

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
  const sourceLabels = { ...SOURCE_LABELS, suggested: 'Suggested' }
</script>

<div class="grid grid-cols-[minmax(0,1fr)] gap-2">
  <ChipSection title="Difficulty">
    <SearchModeSwitch
      isWide
      value={wishes.difficulty}
      options={Difficulties.map((value) => ({
        value,
        label: DIFFICULTY_LABELS[value],
      }))}
      onChange={(difficulty) => onChange({ difficulty })}
    />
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
  {#if wishes.source === 'tags'}
    <TagChoice
      chosen={wishes.tagIds}
      onChange={(tagIds) => onChange({ tagIds })}
    />
  {/if}
  <ChipSection title="Length">
    <SearchModeSwitch
      isWide
      value={wishes.isShort ? 'short' : 'full'}
      options={[
        { value: 'full', label: '9 questions' },
        { value: 'short', label: '5 questions' },
      ]}
      onChange={(value) => onChange({ isShort: value === 'short' })}
    />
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
