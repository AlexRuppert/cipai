<script lang="ts">
  import BookOpenText from '@lucide/svelte/icons/book-open-text'
  import Blocks from '@lucide/svelte/icons/blocks'
  import ChartColumn from '@lucide/svelte/icons/chart-column'
  import Dumbbell from '@lucide/svelte/icons/dumbbell'
  import Ear from '@lucide/svelte/icons/ear'
  import Ellipsis from '@lucide/svelte/icons/ellipsis'
  import Languages from '@lucide/svelte/icons/languages'
  import LibraryBig from '@lucide/svelte/icons/library-big'
  import ListTree from '@lucide/svelte/icons/list-tree'
  import Search from '@lucide/svelte/icons/search'
  import Settings2 from '@lucide/svelte/icons/settings-2'
  import Shuffle from '@lucide/svelte/icons/shuffle'
  import Sprout from '@lucide/svelte/icons/sprout'
  import SquareLibrary from '@lucide/svelte/icons/square-library'
  import Tags from '@lucide/svelte/icons/tags'
  import UserRound from '@lucide/svelte/icons/user-round'

  import CompareBar from '@/components/CompareBar.svelte'
  import ComparisonSheet from '@/components/ComparisonSheet.svelte'
  import CorrectionDialog from '@/components/CorrectionDialog.svelte'
  import DebugMenu from '@/components/DebugMenu.svelte'
  import GrammarSheet from '@/components/GrammarSheet.svelte'
  import OfflineSign from '@/components/OfflineSign.svelte'
  import NoteDialog from '@/components/NoteDialog.svelte'
  import { toaster } from '@/components/Toaster.svelte'
  import { Popover, Portal, Toast } from '@skeletonlabs/skeleton-svelte'
  import type { Component, Snippet } from 'svelte'
  import Router, { push, router } from 'svelte-spa-router'
  import { isFooterHidden } from '@/stores/app'
  import { comparedWords } from '@/stores/comparison'
  import { entryToCorrect } from '@/stores/corrections'
  import { openGrammarPoint } from '@/stores/grammar'
  import { cardOfOpenNote } from '@/stores/notes'
  import { loadUserSettings } from '@/stores/user-settings'
  import { fitButtons } from '@/lib/footer'
  import { planPath } from '@/lib/flashcard/session-plan'
  import { POPUP_ROOM } from '@/lib/popup-room'
  import { innerWidth } from 'svelte/reactivity/window'
  import { goRoute, noteRoute, routes } from './routes'
  interface Props {
    children?: Snippet
  }

  const props: Props = $props()

  loadUserSettings(true)

  type ViewMode = keyof typeof routes
  interface Screen {
    route: ViewMode
    label: string
    icon: Component
    /** Instead of the route: one way to use a screen that has its own entry. */
    path?: string
  }
  /** Those that do not fit are the first in More. The most important comes first. */
  const FOOTER: Screen[] = [
    { route: '/search', label: 'Search', icon: Search },
    { route: '/library', label: 'Library', icon: LibraryBig },
    { route: '/review', label: 'Review', icon: SquareLibrary },
    { route: '/reader', label: 'Reader', icon: BookOpenText },
  ]
  /** Always reached through More. */
  const MORE_GROUPS: Screen[][] = [
    [
      {
        route: '/review',
        label: 'Learn new words',
        icon: Sprout,
        path: planPath({ isLearning: true }),
      },
      {
        route: '/review',
        label: 'Practice words',
        icon: Dumbbell,
        path: planPath({ isPractice: true, only: {}, sort: 'unseen' }),
      },
      { route: '/practice', label: 'Mixed practice', icon: Shuffle },
      { route: '/characters', label: 'Characters', icon: Languages },
      { route: '/grammar', label: 'Grammar', icon: Blocks },
      { route: '/tones', label: 'Train tones', icon: Ear },
    ],
    [
      { route: '/statistics', label: 'Statistics', icon: ChartColumn },
      { route: '/lists', label: 'Lists', icon: ListTree },
      { route: '/tags', label: 'Tags', icon: Tags },
    ],
    [
      { route: '/settings', label: 'Settings', icon: Settings2 },
      { route: '/login', label: 'Account', icon: UserRound },
    ],
  ]
  /** As the class `max-w-md`, so that the buttons stay together on a wide screen. */
  const MAX_FOOTER_WIDTH = 448
  const footer = $derived(
    fitButtons(FOOTER, Math.min(innerWidth.current ?? 0, MAX_FOOTER_WIDTH)),
  )
  const moreGroups = $derived(
    footer.hidden.length ? [footer.hidden, ...MORE_GROUPS] : MORE_GROUPS,
  )

  let activeView = $state<ViewMode>('/search')
  let isMoreOpen = $state<boolean>(false)
  const isMoreActive = $derived(
    moreGroups.flat().some(({ route, path }) => !path && route === activeView),
  )
  /** Screens that belong to another one. */
  const PARENTS: Partial<Record<ViewMode, ViewMode>> = {
    '/': '/search',
    '/characters/train': '/characters',
    '/characters/parts': '/characters',
    '/grammar/practice': '/grammar',
    '/grammar/:id': '/grammar',
    '/lists/suggest': '/lists',
    '/lists/:id': '/lists',
  }
  /** Where words can be selected to be compared. */
  const WITH_COMPARISON = ['/search', '/library']
  /** Their own buttons are at the bottom, near the thumb. */
  const WITHOUT_FOOTER = [
    '/review',
    '/characters/train',
    '/characters/parts',
    '/grammar/practice',
  ]
  /** Changing it reloads the current view. */
  let viewVersion = $state<number>(0)
  function onRouteLoaded(detail: { route: string | RegExp }) {
    const route = detail.route as ViewMode
    activeView = PARENTS[route] ?? route
    noteRoute(route)
  }

  function openFromMore({ route, path }: Screen) {
    isMoreOpen = false
    push(path ?? route)
  }

  const TAB_CLASS =
    'btn relative flex w-full flex-1 flex-col items-center justify-center gap-0.5 p-2 rounded-none text-xs transition-colors'
  function tabColor(isActive: boolean) {
    return isActive
      ? 'text-primary-600-400 font-medium'
      : 'text-surface-400 hover:text-primary-600-400'
  }
</script>

{#snippet tabContent(isActive: boolean, label: string, Icon: Component)}
  {#if isActive}
    <span class="absolute top-0 h-0.5 w-8 rounded-full bg-primary-500"></span>
  {/if}
  <span
    class={[
      'flex size-8 items-center justify-center rounded-full transition-colors',
      isActive ? 'preset-filled-primary-500 shadow-sm' : 'bg-transparent',
    ]}
  >
    <Icon class="size-4.5" />
  </span>
  <span>{label}</span>
{/snippet}

{#snippet footerButton(route: ViewMode, label: string, Icon: Component)}
  <button
    type="button"
    class={[TAB_CLASS, tabColor(activeView === route)]}
    aria-current={activeView === route ? 'page' : undefined}
    onclick={() => goRoute(route)}
  >
    {@render tabContent(activeView === route, label, Icon)}
  </button>
{/snippet}

{#snippet moreMenu()}
  <Popover
    open={isMoreOpen}
    onOpenChange={({ open }) => (isMoreOpen = open)}
    positioning={{ ...POPUP_ROOM, placement: 'top-end' }}
  >
    <Popover.Trigger class={[TAB_CLASS, tabColor(isMoreActive)]}>
      {@render tabContent(isMoreActive, 'More', Ellipsis)}
    </Popover.Trigger>
    <Portal>
      <Popover.Positioner>
        <Popover.Content
          class="animate-rise-in flex w-72 flex-col gap-1 rounded-xl border border-surface-300-700 bg-surface-50-950 p-2 shadow-lg"
        >
          <nav class="flex flex-col gap-1" aria-label="More">
            {#each moreGroups as group, index}
              {#if index > 0}<hr class="hr opacity-60" />{/if}
              {#each group as screen (screen.label)}
                {const { route, label, icon: Icon, path } = $derived(screen)}
                {const isActive = $derived(!path && activeView === route)}
                <button
                  type="button"
                  class={[
                    'btn h-11 justify-start gap-3',
                    isActive ? 'preset-tonal-primary' : 'hover:preset-tonal',
                  ]}
                  aria-current={isActive ? 'page' : undefined}
                  onclick={() => openFromMore(screen)}
                >
                  <Icon class="size-5" />
                  {label}
                </button>
              {/each}
            {/each}
          </nav>
          <!-- signing in or out can change whether it is available -->
          {#key activeView === '/login'}
            <DebugMenu
              isShown={isMoreOpen}
              onChanged={() => (viewVersion += 1)}
            />
          {/key}
        </Popover.Content>
      </Popover.Positioner>
    </Portal>
  </Popover>
{/snippet}

<div
  class="h-svh installed:h-full grid grid-rows-[1fr_auto] pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
>
  <main class="overflow-auto overscroll-contain">
    {#key viewVersion}
      <Router {routes} {onRouteLoaded} />
    {/key}
  </main>

  <footer
    class={[
      'border-t border-surface-300-700 bg-surface-50-950/92 shadow-[0_-8px_24px_rgb(0_0_0/0.08)] backdrop-blur-md pb-[env(safe-area-inset-bottom)]',
      (isFooterHidden.value || WITHOUT_FOOTER.includes(router.location)) &&
        'hidden',
    ]}
  >
    {#if WITH_COMPARISON.includes(router.location)}<CompareBar />{/if}
    <OfflineSign />
    <nav
      aria-label="Main"
      class="flex w-full max-w-md justify-self-center justify-center"
    >
      {#each footer.shown as { route, label, icon } (route)}
        {@render footerButton(route, label, icon)}
      {/each}
      {@render moreMenu()}
    </nav>
  </footer>
</div>
{@render props.children?.()}

{#if entryToCorrect.value}
  <CorrectionDialog
    entry={entryToCorrect.value}
    onClose={() => (entryToCorrect.value = null)}
  />
{/if}

{#if comparedWords.value}
  <ComparisonSheet
    words={comparedWords.value}
    onClose={() => (comparedWords.value = null)}
  />
{/if}

{#if openGrammarPoint.value}
  <GrammarSheet
    id={openGrammarPoint.value}
    onOpen={(id) => (openGrammarPoint.value = id)}
    onClose={() => (openGrammarPoint.value = null)}
  />
{/if}

{#if cardOfOpenNote.value}
  <NoteDialog
    flashcard={cardOfOpenNote.value}
    onClose={() => (cardOfOpenNote.value = null)}
  />
{/if}

<Toast.Group {toaster}>
  {#snippet children(toast)}
    <Toast {toast}>
      <Toast.Message>
        <Toast.Title>{toast.title}</Toast.Title>
        <Toast.Description>{toast.description}</Toast.Description>
      </Toast.Message>
      {#if toast.action}
        <Toast.ActionTrigger class="btn preset-tonal h-11">
          {toast.action.label}
        </Toast.ActionTrigger>
      {/if}
      <Toast.CloseTrigger class="size-11" />
    </Toast>
  {/snippet}
</Toast.Group>
