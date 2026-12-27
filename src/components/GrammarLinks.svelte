<!-- The grammar points that are about a word, on its card. -->
<script lang="ts">
  import { writtenAbout } from '@/lib/grammar/catalogue'
  import { openGrammarPoint } from '@/stores/grammar'
  import Blocks from '@lucide/svelte/icons/blocks'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import { router } from 'svelte-spa-router'

  interface Props {
    word: { charText: string; pinyinText: string }
  }
  let { word }: Props = $props()

  /** Without the one on the screen, whose words open their cards too. */
  const points = $derived(
    writtenAbout(word).filter(
      ({ id }) =>
        id !== openGrammarPoint.value && router.location !== `/grammar/${id}`,
    ),
  )
</script>

{#if points.length}
  <hr class="hr" />
  <ul aria-label="Grammar">
    {#each points as { id, title } (id)}
      <li>
        <button
          type="button"
          class="flex min-h-11 w-full items-center gap-2 pl-2 text-left text-sm text-primary-300"
          onclick={() => (openGrammarPoint.value = id)}
        >
          <Blocks class="size-4 shrink-0" />
          <span class="min-w-0 flex-1">{title}</span>
          <span class="flex w-11 shrink-0 justify-center">
            <ChevronRight class="size-4 opacity-60" />
          </span>
        </button>
      </li>
    {/each}
  </ul>
{/if}
