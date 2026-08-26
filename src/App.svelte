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

  import { toaster } from '@/components/Toaster.svelte'
  import { Toast } from '@skeletonlabs/skeleton-svelte'
  import { title } from 'radashi'
  import type { Snippet } from 'svelte'
  import Router, { push, router } from 'svelte-spa-router'
  import { goRoute, routes } from './routes'
  interface Props {
    children?: Snippet
  }

  const props: Props = $props()

  type ViewMode = keyof typeof routes
  let activeView = $state<ViewMode>('/search')
  function onRouteLoaded(detail: any) {
    activeView = detail.route as ViewMode
  }
</script>

<div class="h-screen grid grid-rows-[auto_1fr_auto]">
  <!-- Header -->
  <header>
    <AppBar>
      <AppBar.Toolbar class="grid-cols-[auto_auto]">
        <AppBar.Headline>
          <p class="text-2xl text-center">
            {title(activeView.substring(1) || 'Search Dictionary')}
          </p>
        </AppBar.Headline>
        <AppBar.Trail>
          <button
            type="button"
            class={[
              'btn-icon hover:preset-tonal',
              activeView === '/tags' && 'preset-tonal-primary',
            ]}
            onclick={() => push('/tags')}><Tags class="size-6" /></button
          >
          <button
            type="button"
            class={[
              'btn-icon hover:preset-tonal',
              activeView === '/settings' && 'preset-tonal-primary',
            ]}
            onclick={() => push('/settings')}
            ><Settings2 class="size-6" /></button
          >
          <button
            type="button"
            class={[
              'btn-icon hover:preset-tonal',
              activeView === '/login' && 'preset-tonal-primary',
            ]}
            onclick={() => push('/login')}><LogIn class="size-6" /></button
          >
        </AppBar.Trail>
      </AppBar.Toolbar>
    </AppBar>
  </header>
  <!-- Main -->
  <main class="overflow-auto">
    <Router {routes} {onRouteLoaded} />
  </main>

  <footer
    class={[
      'border-t rounded-none border-surface-300-700 bg-surface-50-950',
      router.location === '/review' ? 'hidden' : '',
    ]}
  >
    <div class="mx-auto flex w-full max-w-xl justify-center">
      <button
        type="button"
        class={[
          'btn py-3 flex-1 rounded-none flex flex-col gap-1 items-center justify-center max-w-32',
          activeView === '/search' ? 'preset-filled-primary-50-950' : ' ',
        ]}
        onclick={() => goRoute('/search')}
      >
        <Search class="size-5" /><span class="text-sm">Search</span>
      </button>
      <button
        type="button"
        class={[
          'btn py-3 flex-1 rounded-none flex flex-col gap-1 items-center justify-center max-w-32',
          activeView === '/library' ? 'preset-filled-primary-50-950' : ' ',
        ]}
        onclick={() => goRoute('/library')}
      >
        <LibraryBig class="size-5" /><span class="text-sm">Library</span>
      </button>
      <button
        type="button"
        class={[
          'btn py-3 flex-1 rounded-none flex flex-col gap-1 items-center justify-center max-w-32',
          activeView === '/review' ? 'preset-filled-primary-50-950' : ' ',
        ]}
        onclick={() => goRoute('/review')}
      >
        <SquareLibrary class="size-5" /><span class="text-sm">Review</span>
      </button>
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
