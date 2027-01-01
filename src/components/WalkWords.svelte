<!-- Words of a walk by their keys, each with its entry and one button at the right edge. -->
<script lang="ts">
  import { loadWalkEntries, type WalkEntries } from '@/lib/walking/entries'
  import type { Snippet } from 'svelte'
  import { prefersReducedMotion } from 'svelte/motion'
  import { slide } from 'svelte/transition'
  import WordLines from './WordLines.svelte'
  import WordPopup from './WordPopup.svelte'

  interface Props {
    /** See `hardKey`. */
    keys: string[]
    /** Gets the key and the Hanzi. */
    action: Snippet<[key: string, charText: string]>
  }
  let { keys, action }: Props = $props()
  let entries = $state.raw<WalkEntries>(new Map())

  /** Also for those that come later. Without a connection, Hanzi and pinyin are shown. */
  async function load(keys: string[]) {
    if (keys.every((key) => entries.has(key))) return
    entries = (await loadWalkEntries(keys)) ?? entries
  }
  $effect(() => void load(keys))

  function wordOf(key: string) {
    const [charText = '', pinyinText = ''] = key.split('|')
    return { charText, pinyinText, definitions: [] }
  }
</script>

<ul class="flex flex-col">
  {#each keys as key (key)}
    {const entry = $derived(entries.get(key))}
    {const word = $derived(wordOf(key))}
    <li
      class="pb-2"
      transition:slide|local={{
        duration: prefersReducedMotion.current ? 0 : 150,
      }}
    >
      <div
        class="card flex items-center rounded-lg border border-surface-300-700 pl-3.5"
      >
        {#if entry}
          <WordPopup
            phrase={entry}
            enableAddToLibrary={false}
            class="min-h-14 min-w-0 flex-1 py-1.5"
            aria-label={`Dictionary entry of ${word.charText}`}
          >
            <WordLines word={entry} />
          </WordPopup>
        {:else}
          <span class="flex min-h-14 min-w-0 flex-1 items-center py-1.5">
            <WordLines {word} />
          </span>
        {/if}
        {@render action(key, word.charText)}
      </div>
    </li>
  {/each}
</ul>
