<!-- How many words have each level. A tap shows them in the library. -->
<script lang="ts">
  import { LEVEL_COLORS, LEVEL_NAMES } from '@/lib/flashcard/knowledge'
  import { count } from '@/lib/statistics/texts'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'

  interface Props {
    levels: number[]
    onChoose: (level: number) => void
  }
  let { levels, onChoose }: Props = $props()

  const most = $derived(Math.max(1, ...levels))
</script>

<ul>
  {#each levels as words, level (level)}
    <li>
      <button
        type="button"
        class="flex h-11 w-full items-center gap-3 rounded text-left text-sm transition-opacity active:opacity-60 disabled:opacity-50"
        aria-label={`${LEVEL_NAMES[level]}: ${count(words, 'word')}. Show in the library`}
        disabled={words === 0}
        onclick={() => onChoose(level)}
      >
        <span class="w-16 shrink-0">{LEVEL_NAMES[level]}</span>
        <span class="h-3 grow">
          {#if words > 0}
            <span
              class={[
                'block h-full min-w-1 rounded-r',
                LEVEL_COLORS[level] || 'bg-surface-500',
              ]}
              style:width={`${(words / most) * 100}%`}
            ></span>
          {/if}
        </span>
        <span class="w-10 shrink-0 text-right tabular-nums">
          {words.toLocaleString('en')}
        </span>
        <ChevronRight
          class={['size-4 shrink-0 opacity-50', words === 0 && 'invisible']}
        />
      </button>
    </li>
  {/each}
</ul>
