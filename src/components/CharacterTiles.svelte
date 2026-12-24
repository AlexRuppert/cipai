<!-- Many characters to tap. Drawn in steps, because a library can have thousands. -->
<script lang="ts">
  import { countReadings } from '@/lib/characters/bands'
  import { STATUS_MARKS } from '@/lib/reader/reading'
  import type { CharactersDto } from '@/server/api/characters/characters.schema'

  interface Props {
    characters: CharactersDto.OwnCharacter[]
    onSelect: (character: CharactersDto.OwnCharacter) => void
  }
  let { characters, onSelect }: Props = $props()

  const STEP = 100
  let count = $state<number>(STEP)
  let end = $state<HTMLElement>()

  $effect(() => {
    if (count >= characters.length || !end) return
    // a new one for each step, because it reports only changes after its start
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) count += STEP
      },
      { root: end.closest('main'), rootMargin: '0px 0px 100% 0px' },
    )
    observer.observe(end)
    return () => observer.disconnect()
  })
</script>

<ul class="grid grid-cols-[repeat(auto-fill,minmax(--spacing(12),1fr))] gap-1">
  {#each characters.slice(0, count) as character (character.char)}
    {const { known, total } = $derived(countReadings(character))}
    <li>
      <button
        type="button"
        class={[
          'relative flex h-12 w-full items-center justify-center rounded-t-xs border-b-2 text-2xl',
          character.isKnown
            ? `bg-surface-500/10 ${STATUS_MARKS.known}`
            : STATUS_MARKS.learning,
        ]}
        aria-label={`${character.char}, ${character.isKnown ? 'known' : 'learning'}${total > 1 ? `, ${known} of ${total} readings known` : ''}`}
        onclick={() => onSelect(character)}
      >
        <span lang="zh">{character.char}</span>
        {#if total > 1}
          <span class="absolute top-1 right-1 flex gap-0.5">
            {#each { length: total }, i}
              <span
                class={[
                  'size-1.5 rounded-full border border-surface-200',
                  i < known && 'bg-surface-200',
                ]}
              ></span>
            {/each}
          </span>
        {/if}
      </button>
    </li>
  {/each}
</ul>
<div bind:this={end}></div>
