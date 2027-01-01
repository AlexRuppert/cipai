<!-- After a round: what was heard, with what was hard first. -->
<script lang="ts">
  import { ReaderApi } from '@/lib/api/reader'
  import { count } from '@/lib/count'
  import { hardKey } from '@/lib/walking/words'
  import type { WalkingDto } from '@/server/api/walking/walking.schema'
  import { openText, startOfReading } from '@/stores/reader'
  import { isHardWord, markWord, unmarkWord } from '@/stores/walking'
  import Flag from '@lucide/svelte/icons/flag'
  import { untrack } from 'svelte'
  import { push } from 'svelte-spa-router'
  import WalkWords from './WalkWords.svelte'

  interface Props {
    /** Those that were heard. */
    words?: WalkingDto.Word[]
    text?: {
      id: number
      heading: string
      total: number
      /** The number of the first one that was heard, from 0. */
      first: number
      heard: WalkingDto.Sentence[]
      /** Those that the user went back to. */
      repeated: WalkingDto.Sentence[]
    }
  }
  let { words = [], text }: Props = $props()

  // the order stays while the user changes marks
  const byKey = $derived(new Map(words.map((word) => [hardKey(word), word])))
  const keys = $derived.by(() => {
    const all = [...byKey.keys()]
    return untrack(() =>
      all.toSorted((a, b) => Number(isHardWord(b)) - Number(isHardWord(a))),
    )
  })
  const marked = $derived(keys.filter(isHardWord).length)

  async function read(start: number | null) {
    if (!text) return
    const { id } = text
    const saved = await ReaderApi.getText(id)
    if (!saved) return
    openText(saved.content, { ...saved, id })
    startOfReading.value = start
    push('/reader')
  }
</script>

{#if text}
  <div>
    <button
      type="button"
      class="text-left text-lg underline decoration-dotted underline-offset-4"
      lang="zh"
      onclick={() => read(text.heard.at(-1)?.start ?? null)}
    >
      {text.heading}
    </button>
    <p>
      {text.heard.length === text.total
        ? `All ${count(text.total, 'sentence')} heard`
        : `Sentences ${text.first + 1} to ${text.first + text.heard.length} of ${text.total} heard`}
    </p>
  </div>
  {#if text.repeated.length}
    <h2 class="heading">Repeated</h2>
    <ul class="grid gap-2">
      {#each text.repeated as sentence (sentence.start)}
        <li>
          <button
            type="button"
            class="card w-full rounded-lg border border-surface-300-700 px-3.5 py-2 text-left"
            title="Open in the reader"
            onclick={() => read(sentence.start)}
          >
            <span class="block text-lg" lang="zh">{sentence.text}</span>
            {#if sentence.translation}
              <span class="block text-sm opacity-70">
                {sentence.translation}
              </span>
            {/if}
          </button>
        </li>
      {/each}
    </ul>
  {:else}
    <p class="text-sm">
      Sentences that you repeat with “back” are listed here, to look at them in
      the reader.
    </p>
  {/if}
{:else}
  <p>
    {count(words.length, 'word')} heard, {marked || 'none'} marked as hard. The flag
    changes the mark.
  </p>
  <div class="-ml-3.5">
    <WalkWords {keys}>
      {#snippet action(key, charText)}
        {const isHard = $derived(isHardWord(key))}
        <button
          type="button"
          class={[
            'btn-icon size-11 shrink-0 transition-colors motion-reduce:transition-none',
            isHard && 'text-(--screen)',
          ]}
          aria-label={`${charText} is hard`}
          title="Hard"
          aria-pressed={isHard}
          onclick={() => (isHard ? unmarkWord(key) : markWord(byKey.get(key)!))}
        >
          <Flag class={['size-4', isHard ? 'fill-current' : 'opacity-60']} />
        </button>
      {/snippet}
    </WalkWords>
  </div>
{/if}
