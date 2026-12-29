<script lang="ts">
  import GrammarDetails from '@/components/GrammarDetails.svelte'
  import Notice from '@/components/Notice.svelte'
  import { entryOf } from '@/lib/grammar/catalogue'
  import { grammarPoints } from '@/lib/grammar/points'
  import { goRoute } from '@/routes'
  import ArrowLeft from '@lucide/svelte/icons/arrow-left'
  import { push } from 'svelte-spa-router'

  interface Props {
    params?: { id: string }
  }
  let { params }: Props = $props()

  const point = $derived(grammarPoints.get(params?.id ?? ''))
  const entry = $derived(entryOf(params?.id ?? ''))

  /** Another screen or point may have been scrolled. */
  const showTop = (header: HTMLElement) =>
    header.closest('main')?.scrollTo({ top: 0 })
</script>

<div class="mx-auto w-full max-w-3xl px-3 pb-8">
  {#if point && entry}
    {#key point.id}
      <header class="flex items-start pt-2" {@attach showTop}>
        <button
          type="button"
          class="btn-icon -ml-3 size-11 shrink-0"
          aria-label="All grammar points"
          title="All grammar points"
          onclick={() => goRoute('/grammar')}
        >
          <ArrowLeft class="size-5" />
        </button>
        <h1 class="min-w-0 flex-1 py-2 text-xl font-semibold text-(--screen)">
          {entry.title}
        </h1>
        <span class="shrink-0 py-3 text-sm opacity-60">HSK {entry.level}</span>
      </header>

      <GrammarDetails {point} {entry} onOpen={(id) => push(`/grammar/${id}`)} />
    {/key}
  {:else}
    <Notice
      text="There is no such grammar point."
      action="All grammar points"
      onAction={() => goRoute('/grammar')}
    />
  {/if}
</div>
