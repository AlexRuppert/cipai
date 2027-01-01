<!-- Which words a round has, and how many. It says why they were chosen, but not which, as that would give them away. -->
<script lang="ts">
  import { count } from '@/lib/count'
  import {
    ROUND_SIZES,
    WORD_KINDS,
    type WordKind,
    type WordReason,
  } from '@/lib/walking/words'
  import type { WalkingDto } from '@/server/api/walking/walking.schema'
  import { saveWalk, walk } from '@/stores/walking'
  import SearchModeSwitch from './SearchModeSwitch.svelte'

  interface Props {
    /** Of the round; null while they are loaded. */
    words: WalkingDto.Word[] | null
  }
  let { words }: Props = $props()

  const KINDS: Record<WordKind, { label: string; about: string }> = {
    mixed: {
      label: 'Mixed',
      about:
        'Every second word is one that you have problems with. The others are due or recently learned.',
    },
    recent: {
      label: 'Recent',
      about: 'Words that you learned or reviewed in the last two weeks.',
    },
    hard: {
      label: 'Hard',
      about: 'Words that you marked as hard on a walk.',
    },
    problems: {
      label: 'Problems',
      about:
        'Words that you often forget and do not know well yet, and those marked as hard.',
    },
  }
  const REASONS: Record<WordReason, string> = {
    hard: 'marked as hard',
    forgotten: 'often forgotten',
    due: 'due',
    recent: 'recently learned',
    other: 'others that you know least',
  }
  /** Such as "3 often forgotten, 2 due". */
  const reasons = $derived(
    Object.entries(REASONS)
      .map(([reason, label]) => {
        const n = words?.filter((word) => word.reason === reason).length
        return n ? `${n} ${label}` : ''
      })
      .filter(Boolean)
      .join(', '),
  )
</script>

<SearchModeSwitch
  isWide
  value={walk.value.kind}
  options={WORD_KINDS.map((kind) => ({
    value: kind,
    label: KINDS[kind].label,
  }))}
  onChange={(kind) => saveWalk({ kind })}
/>
<SearchModeSwitch
  isWide
  value={String(walk.value.size)}
  options={ROUND_SIZES.map((size) => ({
    value: String(size),
    label: `${size} words`,
  }))}
  onChange={(value) =>
    saveWalk({ size: ROUND_SIZES.find((size) => String(size) === value) })}
/>
<div>
  <p>{KINDS[walk.value.kind].about}</p>
  <!-- the line keeps its place while it is loaded -->
  <p class="min-h-12 pt-1 text-sm text-secondary-300" role="status">
    {#if words?.length}
      {count(words.length, 'word')}: {reasons}
    {:else if words}
      There are none at the moment. A round has only words that you reviewed at
      least once.
    {/if}
  </p>
</div>
