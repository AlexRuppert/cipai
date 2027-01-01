<script lang="ts">
  import BookOpenText from '@lucide/svelte/icons/book-open-text'
  import Blocks from '@lucide/svelte/icons/blocks'
  import ChartColumn from '@lucide/svelte/icons/chart-column'
  import Dumbbell from '@lucide/svelte/icons/dumbbell'
  import AudioLines from '@lucide/svelte/icons/audio-lines'
  import Ear from '@lucide/svelte/icons/ear'
  import Ellipsis from '@lucide/svelte/icons/ellipsis'
  import Footprints from '@lucide/svelte/icons/footprints'
  import Languages from '@lucide/svelte/icons/languages'
  import LibraryBig from '@lucide/svelte/icons/library-big'
  import ListTree from '@lucide/svelte/icons/list-tree'
  import Search from '@lucide/svelte/icons/search'
  import Settings2 from '@lucide/svelte/icons/settings-2'
  import Shuffle from '@lucide/svelte/icons/shuffle'
  import Sprout from '@lucide/svelte/icons/sprout'
  import Split from '@lucide/svelte/icons/split'
  import SquareLibrary from '@lucide/svelte/icons/square-library'
  import Tags from '@lucide/svelte/icons/tags'
  import UserRound from '@lucide/svelte/icons/user-round'

  import CompareBar from '@/components/CompareBar.svelte'
  import ComparisonSheet from '@/components/ComparisonSheet.svelte'
  import CorrectionDialog from '@/components/CorrectionDialog.svelte'
  import DebugMenu from '@/components/DebugMenu.svelte'
  import GrammarSheet from '@/components/GrammarSheet.svelte'
  import Hotkeys from '@/components/Hotkeys.svelte'
  import OfflineSign from '@/components/OfflineSign.svelte'
  import MoreTile from '@/components/MoreTile.svelte'
  import NoteDialog from '@/components/NoteDialog.svelte'
  import { toaster } from '@/components/Toaster.svelte'
  import VoiceQuestion from '@/components/VoiceQuestion.svelte'
  import { Popover, Portal, Toast } from '@skeletonlabs/skeleton-svelte'
  import type { Component, Snippet } from 'svelte'
  import Router, { push, router } from 'svelte-spa-router'
  import { isFooterHidden } from '@/stores/app'
  import { comparedWords } from '@/stores/comparison'
  import { entryToCorrect } from '@/stores/corrections'
  import { openGrammarPoint } from '@/stores/grammar'
  import { mixUps } from '@/stores/mix-ups'
  import { cardOfOpenNote } from '@/stores/notes'
  import { loadUserSettings } from '@/stores/user-settings'
  import { fitButtons } from '@/lib/footer'
  import { keyHint } from '@/lib/shortcuts'
  import { openMixUps } from '@/lib/mix-ups/mix-ups'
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
    /** Its `data-screen` in app.css, if that is not the one of the route. */
    color?: string
    /** Opens it from More. */
    key?: string
  }
  interface Group {
    title: string
    screens: Screen[]
  }
  /** Those that do not fit move into the last row of More. The most important comes first. */
  const FOOTER: Screen[] = [
    { route: '/search', label: 'Search', icon: Search },
    { route: '/library', label: 'Library', icon: LibraryBig },
    { route: '/review', label: 'Review', icon: SquareLibrary },
    { route: '/reader', label: 'Reader', icon: BookOpenText },
  ]
  /** Always reached through More, where three fit in a row. */
  const moreGroups: Group[] = $derived([
    {
      title: 'Words',
      screens: [
        {
          route: '/review',
          label: 'New words',
          key: 'N',
          icon: Sprout,
          path: planPath({ isLearning: true }),
          color: 'new-words',
        },
        {
          route: '/review',
          label: 'Known words',
          key: 'K',
          icon: Dumbbell,
          path: planPath({ isPractice: true, only: {}, sort: 'unseen' }),
        },
        { route: '/practice', label: 'AI exercises', key: 'E', icon: Shuffle },
      ],
    },
    {
      title: 'Train',
      screens: [
        {
          route: '/characters',
          label: 'Characters',
          key: 'C',
          icon: Languages,
        },
        { route: '/grammar', label: 'Grammar', key: 'G', icon: Blocks },
        { route: '/tones', label: 'Tones', key: 'T', icon: Ear },
        {
          route: '/listening',
          label: 'Listening',
          key: 'H',
          icon: AudioLines,
        },
        { route: '/walking', label: 'Walking', key: 'W', icon: Footprints },
        ...(openMixUps(mixUps.value).length
          ? [
              {
                route: '/mix-ups' as const,
                label: 'Mix-ups',
                key: 'M',
                icon: Split,
              },
            ]
          : []),
      ],
    },
    {
      title: 'My learning',
      screens: [
        { route: '/lists', label: 'Lists', key: 'L', icon: ListTree },
        { route: '/tags', label: 'Tags', key: 'A', icon: Tags },
        {
          route: '/statistics',
          label: 'Statistics',
          key: 'S',
          icon: ChartColumn,
        },
      ],
    },
  ])
  /** The last row of More, together with the debug tools. */
  const APP_SCREENS: Screen[] = [
    { route: '/settings', label: 'Settings', key: 'I', icon: Settings2 },
    { route: '/login', label: 'Account', key: 'U', icon: UserRound },
  ]
  /** As the class `max-w-md`, so that the buttons stay together on a wide screen. */
  const MAX_FOOTER_WIDTH = 448
  const footer = $derived(
    fitButtons(FOOTER, Math.min(innerWidth.current ?? 0, MAX_FOOTER_WIDTH)),
  )
  const lastScreens = $derived([...footer.hidden, ...APP_SCREENS])

  let activeView = $state<ViewMode>('/search')
  let isMoreOpen = $state<boolean>(false)
  const isMoreActive = $derived(
    [...moreGroups.flatMap(({ screens }) => screens), ...lastScreens].some(
      ({ route, path }) => !path && route === activeView,
    ),
  )
  /** Screens that belong to another one. */
  const PARENTS: Partial<Record<ViewMode, ViewMode>> = {
    '/': '/search',
    '/characters/train': '/characters',
    '/characters/parts': '/characters',
    '/mix-ups/untangle': '/mix-ups',
    '/grammar/practice': '/grammar',
    '/grammar/practice/measure-words': '/grammar',
    '/grammar/:id': '/grammar',
    '/lists/suggest': '/lists',
    '/lists/mission': '/lists',
    '/lists/mission/:id': '/lists',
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
    '/grammar/practice/measure-words',
    '/mix-ups/untangle',
  ]
  /** Changing it reloads the current view. */
  let viewVersion = $state<number>(0)
  function onRouteLoaded(detail: { route: string | RegExp }) {
    const route = detail.route as ViewMode
    activeView = PARENTS[route] ?? route
    document.documentElement.dataset.screen = activeView
    noteRoute(route)
  }

  function openFromMore({ route, path }: Screen) {
    isMoreOpen = false
    push(path ?? route)
  }

  const isFooterShown = $derived(
    !isFooterHidden.value && !WITHOUT_FOOTER.includes(router.location),
  )
  const MORE_DIGIT = FOOTER.length + 1
  const digitOf = (route: ViewMode) =>
    FOOTER.findIndex((screen) => screen.route === route) + 1

  /** Not over a dialog, whose input would be lost. More is one too, but has none. */
  function openByDigit(digit: number, hasPopup: boolean): boolean {
    if (hasPopup && !isMoreOpen) return false
    if (digit === MORE_DIGIT && isFooterShown) {
      isMoreOpen = !isMoreOpen
      return true
    }
    const screen = FOOTER[digit - 1]
    if (screen) openFromMore(screen)
    return !!screen
  }

  const TAB_CLASS =
    'btn relative flex w-full flex-1 flex-col items-center justify-center gap-0.5 p-2 rounded-none text-xs transition-colors'
  function tabColor(isActive: boolean) {
    return isActive
      ? 'text-(--screen) font-medium'
      : 'text-surface-400 hover:text-(--screen)'
  }
</script>

{#snippet tabContent(
  isActive: boolean,
  label: string,
  Icon: Component,
  iconColor?: string,
)}
  {#if isActive}
    <span class="absolute top-0 h-0.5 w-8 rounded-full bg-(--screen)"></span>
  {/if}
  <span
    class={[
      'flex size-8 items-center justify-center rounded-full transition-colors',
      isActive ? 'bg-(--screen) text-surface-950 shadow-sm' : iconColor,
    ]}
  >
    <Icon class="size-4.5" />
  </span>
  <span>{label}</span>
{/snippet}

{#snippet footerButton(route: ViewMode, label: string, Icon: Component)}
  <button
    type="button"
    data-screen={route}
    class={[TAB_CLASS, tabColor(activeView === route)]}
    aria-current={activeView === route ? 'page' : undefined}
    {...keyHint(`Alt ${digitOf(route)}`)}
    onclick={() => goRoute(route)}
  >
    {@render tabContent(activeView === route, label, Icon, 'text-(--screen)')}
  </button>
{/snippet}

{#snippet moreTile(screen: Screen)}
  {const { route, label, icon, path, color, key } = $derived(screen)}
  <MoreTile
    {label}
    {icon}
    {key}
    data-screen={color ?? route}
    isActive={!path && activeView === route}
    onclick={() => openFromMore(screen)}
  />
{/snippet}

{#snippet moreMenu()}
  <Popover
    open={isMoreOpen}
    onOpenChange={({ open }) => (isMoreOpen = open)}
    positioning={{ ...POPUP_ROOM, placement: 'top-end' }}
  >
    <Popover.Trigger
      data-screen={isMoreActive ? activeView : undefined}
      class={[TAB_CLASS, tabColor(isMoreActive)]}
      {...keyHint(`Alt ${MORE_DIGIT}`)}
    >
      {@render tabContent(isMoreActive, 'More', Ellipsis)}
    </Popover.Trigger>
    <Portal>
      <Popover.Positioner>
        <Popover.Content
          class="animate-rise-in w-80 max-w-[calc(100vw-1rem)] rounded-xl border border-surface-300-700 bg-surface-50-950 p-2 shadow-lg"
        >
          <nav class="flex flex-col gap-1" aria-label="More">
            {#each moreGroups as { title, screens } (title)}
              <h2 class="heading px-3 pt-1 text-sm">{title}</h2>
              <div class="grid grid-cols-3">
                {#each screens as screen (screen.label)}
                  {@render moreTile(screen)}
                {/each}
              </div>
            {/each}
            <hr class="hr opacity-60" />
            <div class="grid grid-cols-3">
              {#each lastScreens as screen (screen.label)}
                {@render moreTile(screen)}
              {/each}
              <!-- signing in or out can change whether it is available -->
              {#key activeView === '/login'}
                <DebugMenu
                  isShown={isMoreOpen}
                  onChanged={() => (viewVersion += 1)}
                />
              {/key}
            </div>
          </nav>
        </Popover.Content>
      </Popover.Positioner>
    </Portal>
  </Popover>
{/snippet}

<!-- first, so that it sees a key before the screens do -->
<Hotkeys onScreen={openByDigit} />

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
      !isFooterShown && 'hidden',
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

<VoiceQuestion />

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
