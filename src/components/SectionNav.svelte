<!-- Stays at the top of a long screen, says which of its sections is reached and opens the menu of all. -->
<script lang="ts">
  import ChevronDown from '@lucide/svelte/icons/chevron-down'
  import { untrack } from 'svelte'
  import { scrollSteadily } from '@/lib/steady-scroll'
  import ChoiceSheet from './ChoiceSheet.svelte'

  interface Props {
    /** What the sections are called together, such as "Chapters". */
    title: string
    /** Those on the same screen, which carry their titles as `data-section`. */
    sections: { title: string; detail?: string }[]
  }
  let { title, sections }: Props = $props()

  let nav = $state<HTMLElement>()
  let reached = $state('')
  let isOpen = $state<boolean>(false)
  /** Chosen last, until the user scrolls: the last sections are too short to reach the top. */
  let chosen: string | undefined

  const titles = $derived(sections.map(({ title }) => title))
  /** None as long as the bar is not at the top yet. */
  const current = $derived(titles.includes(reached) ? reached : undefined)

  const elements = () => [
    ...(nav?.closest('main')?.querySelectorAll<HTMLElement>('[data-section]') ??
      []),
  ]

  /** At once: a smooth way across all of them takes seconds. */
  function show(title: string) {
    chosen = title
    update()
    const section = elements().find(({ dataset }) => dataset.section === title)
    scrollSteadily(() => section?.scrollIntoView())
  }

  /** The last section that has come up to here, or the last of all at the end of the screen. */
  function update() {
    const main = nav?.closest('main')
    if (!nav || !main) return
    const { top, bottom } = nav.getBoundingClientRect()
    const isAtTop = top <= main.getBoundingClientRect().top + 1
    const line = bottom + 16
    const isAtEnd =
      main.scrollTop > 0 &&
      main.scrollTop + main.clientHeight >= main.scrollHeight - 2
    const last = elements().findLast(
      (section) => section.getBoundingClientRect().top <= line,
    )
    reached =
      (chosen && titles.includes(chosen) ? chosen : undefined) ??
      (isAtEnd ? titles.at(-1) : isAtTop ? last?.dataset.section : undefined) ??
      ''
  }

  function followScrolling(element: HTMLElement) {
    // again for other sections, when the filter changes
    if (titles.length) untrack(update)
    const main = element.closest('main')
    const release = () => (chosen = undefined)
    main?.addEventListener('scroll', update, { passive: true })
    main?.addEventListener('pointerdown', release)
    main?.addEventListener('wheel', release, { passive: true })
    return () => {
      main?.removeEventListener('scroll', update)
      main?.removeEventListener('pointerdown', release)
      main?.removeEventListener('wheel', release)
    }
  }
</script>

<nav
  bind:this={nav}
  {@attach followScrolling}
  class="sticky top-0 z-10 -mx-4 border-b border-surface-300-700 bg-surface-50-950/92 px-4 backdrop-blur-md"
  aria-label={title}
>
  <button
    type="button"
    class="flex h-11 w-full items-center pl-3.5 text-left"
    aria-haspopup="dialog"
    onclick={() => (isOpen = true)}
  >
    <span class="min-w-0 flex-1 truncate">{current ?? title}</span>
    <span class="flex w-11 shrink-0 justify-center">
      <ChevronDown class="size-5 opacity-60" />
    </span>
  </button>
</nav>

{#if isOpen}
  <ChoiceSheet
    {title}
    options={sections.map(({ title, detail }) => ({
      value: title,
      label: title,
      detail,
    }))}
    value={current}
    onChoose={show}
    onClose={() => (isOpen = false)}
  />
{/if}
