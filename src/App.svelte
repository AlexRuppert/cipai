<script lang="ts">
  import {
    LibraryBig,
    LogIn,
    Search,
    Settings2,
    SquareLibrary,
    Tags,
  } from '@lucide/svelte'

  import { AppBar } from '@skeletonlabs/skeleton-svelte'

  import DebugMenu from '@/components/DebugMenu.svelte'
  import { toaster } from '@/components/Toaster.svelte'
  import { Toast } from '@skeletonlabs/skeleton-svelte'
  import { title } from 'radashi'
  import type { Component, Snippet } from 'svelte'
  import Router, { push, router } from 'svelte-spa-router'
  import { goRoute, routes } from './routes'
  interface Props {
    children?: Snippet
  }

  const props: Props = $props()

  type ViewMode = keyof typeof routes
  let activeView = $state<ViewMode>('/search')
  /** Changing it reloads the current view. */
  let viewVersion = $state<number>(0)
  function onRouteLoaded(detail: { route: string | RegExp }) {
    activeView = detail.route as ViewMode
  }
</script>

{#snippet headerButton(route: ViewMode, Icon: Component)}
  <button
    type="button"
    class={[
      'btn-icon hover:preset-tonal size-10',
      activeView === route && 'preset-tonal-primary',
    ]}
    onclick={() => push(route)}
  >
    <Icon class="size-6" />
  </button>
{/snippet}

{#snippet footerButton(route: ViewMode, label: string, Icon: Component)}
  <button
    type="button"
    class={[
      'btn relative flex w-full flex-1 flex-col items-center justify-center gap-0.5 p-2 rounded-none text-xs transition-colors',
      activeView === route
        ? 'text-primary-600-400 font-medium'
        : 'text-surface-500 hover:text-primary-600-400',
    ]}
    onclick={() => goRoute(route)}
  >
    {#if activeView === route}
      <span class="absolute top-0 h-0.5 w-8 rounded-full bg-primary-500"></span>
    {/if}
    <span
      class={[
        'flex size-8 items-center justify-center rounded-full transition-colors',
        activeView === route
          ? 'preset-filled-primary-500 shadow-sm'
          : 'bg-transparent',
      ]}
    >
      <Icon class="size-4.5" />
    </span>
    <span>{label}</span>
  </button>
{/snippet}

<div
  class="h-svh grid grid-rows-[auto_1fr_auto] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
>
  <!-- Header -->
  <header>
    <AppBar
      class="px-3 pb-1 pt-[calc(--spacing(1)+env(safe-area-inset-top))] bg-gray-950 bg-linear-150 from-0% from-secondary-800/30  to-secondary-800/20"
    >
      <AppBar.Toolbar class="grid-cols-[auto_auto]">
        <AppBar.Headline>
          <p
            class="text-lg tracking-tight font-light text-center uppercase text-secondary-200"
          >
            {title(activeView.substring(1) || 'Search Dictionary')}
          </p>
        </AppBar.Headline>
        <AppBar.Trail>
          <!-- signing in or out can change whether it is available -->
          {#key activeView === '/login'}
            <DebugMenu onChanged={() => (viewVersion += 1)} />
          {/key}
          {@render headerButton('/tags', Tags)}
          {@render headerButton('/settings', Settings2)}
          {@render headerButton('/login', LogIn)}
        </AppBar.Trail>
      </AppBar.Toolbar>
    </AppBar>
  </header>
  <!-- Main -->
  <main class="overflow-auto">
    {#key viewVersion}
      <Router {routes} {onRouteLoaded} />
    {/key}
  </main>

  <footer
    class={[
      'border-t border-surface-300-700 bg-surface-50-950/92 shadow-[0_-8px_24px_rgb(0_0_0/0.08)] backdrop-blur-md pb-[env(safe-area-inset-bottom)]',
      router.location === '/review' ? 'hidden' : '',
    ]}
  >
    <div class="flex w-full max-w-md justify-self-center justify-center">
      {@render footerButton('/search', 'Search', Search)}
      {@render footerButton('/library', 'Library', LibraryBig)}
      {@render footerButton('/review', 'Review', SquareLibrary)}
    </div>
  </footer>
</div>
{@render props.children?.()}

<Toast.Group {toaster}>
  {#snippet children(toast)}
    <Toast {toast}>
      <Toast.Message>
        <Toast.Title>{toast.title}</Toast.Title>
        <Toast.Description>{toast.description}</Toast.Description>
      </Toast.Message>
      <Toast.CloseTrigger />
    </Toast>
  {/snippet}
</Toast.Group>
