<!-- All grammar points to choose some, those in learning first. Import it only when it is needed: it brings all texts. -->
<script lang="ts">
  import { chapters, isWritten } from '@/lib/grammar/catalogue'
  import { filterChapters, type CatalogueEntry } from '@/lib/grammar/grammar'
  import { grammarPoints } from '@/lib/grammar/points'
  import { searchPoints } from '@/lib/grammar/search'
  import { grammarStates } from '@/stores/grammar'
  import Check from '@lucide/svelte/icons/check'
  import GrammarPattern from './GrammarPattern.svelte'
  import Notice from './Notice.svelte'
  import SearchInput from './SearchInput.svelte'

  interface Props {
    chosen: string[]
    /** No more can be chosen. */
    isFull: boolean
    onToggle: (id: string) => void
  }
  let { chosen, isFull, onToggle }: Props = $props()

  let query = $state<string>('')

  const written = filterChapters(chapters, ({ id }) => isWritten(id))
  const isLearning = ({ id }: CatalogueEntry) =>
    grammarStates.value?.[id] === 'learning'
  const groups = $derived.by(() => {
    if (query.trim())
      return [
        { title: '', points: searchPoints(query, written, grammarPoints) },
      ]
    const learning = written.flatMap(({ points }) => points.filter(isLearning))
    return [
      { title: 'In learning', points: learning },
      ...filterChapters(written, (entry) => !isLearning(entry)),
    ].filter(({ points }) => points.length)
  })
</script>

<!-- it stays at the top, above the entries -->
<div class="sticky top-0 z-10 bg-surface-100-900 pb-1">
  <SearchInput
    placeholder="Search grammar"
    bind:searchQuery={query}
    onSubmit={() => {}}
  />
</div>
{#each groups as { title, points } (title)}
  <section class="pt-2" aria-label={title || 'Found'}>
    {#if title}<h2 class="heading-band text-sm">{title}</h2>{/if}
    <ul class="divide-y divide-surface-300-700">
      {#each points as { id, title, pattern, level } (id)}
        {const isOn = $derived(chosen.includes(id))}
        <li>
          <button
            type="button"
            class="flex min-h-14 w-full items-center gap-2 py-2 pl-3 text-left disabled:opacity-50"
            aria-pressed={isOn}
            disabled={isFull && !isOn}
            onclick={() => onToggle(id)}
          >
            <span class="min-w-0 flex-1">
              <span class={['block font-medium', isOn && 'text-primary-300']}>
                {title}
              </span>
              <span class="block text-sm">
                <GrammarPattern {pattern} />
              </span>
            </span>
            <span class="flex w-11 shrink-0 justify-center text-xs">
              {#if isOn}
                <Check class="animate-rise-in size-5 text-primary-300" />
              {:else}
                HSK {level}
              {/if}
            </span>
          </button>
        </li>
      {/each}
    </ul>
  </section>
{/each}
{#if query.trim() && !groups[0]?.points.length}
  <Notice text="No grammar points fit." />
{/if}
