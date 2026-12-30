<!-- The pairs of words and characters that the user confused more than once, side by side. -->
<script lang="ts">
  import { hotkey } from '@/lib/shortcuts'
  import LoadingBar from '@/components/LoadingBar.svelte'
  import MainButton from '@/components/MainButton.svelte'
  import Notice from '@/components/Notice.svelte'
  import WordLines from '@/components/WordLines.svelte'
  import WordPopup from '@/components/WordPopup.svelte'
  import { openMixUps, pairOf } from '@/lib/mix-ups/mix-ups'
  import { loadPairEntries, type PairEntries } from '@/lib/mix-ups/pair-words'
  import { canUntangle } from '@/lib/mix-ups/untangle'
  import { keepToastsAbove } from '@/lib/toast-room'
  import { goRoute } from '@/routes'
  import { mixUps, removeMixUp } from '@/stores/mix-ups'
  import { syncTraining } from '@/stores/training'
  import Play from '@lucide/svelte/icons/play'
  import X from '@lucide/svelte/icons/x'
  import { prefersReducedMotion } from 'svelte/motion'
  import { push } from 'svelte-spa-router'
  import { slide } from 'svelte/transition'

  let entries = $state.raw<PairEntries>(new Map())
  let isLoading = $state<boolean>(true)
  const keys = $derived(openMixUps(mixUps.value))

  /** Without an entry, there is nothing to ask about. */
  function canStart(key: string) {
    const [a, b] = pairOf(key).map((text) => entries.get(text))
    return !!a && !!b && canUntangle([a, b])
  }

  async function load() {
    // with what was confused on other devices
    await syncTraining()
    entries = (await loadPairEntries(keys)) ?? entries
    isLoading = false
  }
  load()
</script>

<div class="flex h-full flex-col">
  <div class="min-h-0 grow overflow-y-auto overscroll-contain">
    <div class="page">
      {#if isLoading}
        <LoadingBar />
      {/if}
      <h1 class="page-title pb-1 pl-3.5">Mix-ups</h1>
      {#if keys.length}
        <p class="pb-3 pl-3.5 text-sm opacity-80">
          You confused these more than once. They are asked more often until you
          tell them apart on two different days.
        </p>
        <ul class="flex flex-col">
          {#each keys as key (key)}
            {const pair = $derived(pairOf(key))}
            <li
              class="pb-2"
              transition:slide|local={{
                duration: prefersReducedMotion.current ? 0 : 150,
              }}
            >
              <div
                class="card flex items-center rounded-lg border border-surface-300-700 pl-3.5"
              >
                <div class="grid min-w-0 flex-1 grid-cols-2 gap-3">
                  {#each pair as text (text)}
                    {const entry = $derived(entries.get(text))}
                    {#if entry}
                      <WordPopup
                        phrase={entry}
                        class="min-h-16 min-w-0 py-1.5"
                        aria-label={`Dictionary entry of ${text}`}
                      >
                        <WordLines word={entry} />
                      </WordPopup>
                    {:else}
                      <span
                        class="flex min-h-16 items-center text-xl"
                        lang="zh"
                      >
                        {text}
                      </span>
                    {/if}
                  {/each}
                </div>
                {#if canStart(key)}
                  <button
                    type="button"
                    class="btn-icon size-11 shrink-0"
                    aria-label={`Untangle ${pair.join(' and ')}`}
                    title="Untangle"
                    onclick={() =>
                      push(`/mix-ups/untangle?pair=${encodeURIComponent(key)}`)}
                  >
                    <Play class="size-4 text-(--screen)" />
                  </button>
                {/if}
                <button
                  type="button"
                  class="btn-icon size-11 shrink-0"
                  aria-label={`Remove ${pair.join(' and ')}`}
                  title="Remove"
                  onclick={() => removeMixUp(key)}
                >
                  <X class="size-4 opacity-60" />
                </button>
              </div>
            </li>
          {/each}
        </ul>
      {:else if !isLoading}
        <Notice
          text="No mix-ups. Words and characters that you confuse twice appear here."
          action="Train characters"
          onAction={() => goRoute('/characters')}
        />
      {/if}
    </div>
  </div>
  {#if keys.some(canStart)}
    <div
      class="flex shrink-0 justify-center px-4 py-2"
      {@attach keepToastsAbove}
    >
      <MainButton
        keys={hotkey('Enter')}
        onclick={() => goRoute('/mix-ups/untangle')}
      >
        Untangle
      </MainButton>
    </div>
  {/if}
</div>
