<script lang="ts">
  import { LogIn, Search, Settings2 } from '@lucide/svelte'

  import { AppBar } from '@skeletonlabs/skeleton-svelte'

  import { toaster } from '@/components/Toaster.svelte'
  import Login from '@/views/Login.svelte'
  import SearchDictionary from '@/views/SearchDictionary.svelte'
  import Settings from '@/views/Settings.svelte'
  import { Toast } from '@skeletonlabs/skeleton-svelte'
  import { title } from 'radashi'
  import type { Snippet } from 'svelte'
  interface Props {
    children?: Snippet
  }

  const props: Props = $props()

  const viewModes = ['search', 'settings', 'login'] as const
  type ViewMode = (typeof viewModes)[number]

  let activeView = $state<ViewMode>('search')
</script>

<div class="h-screen grid grid-rows-[auto_1fr_auto]">
  <!-- Header -->
  <header>
    <AppBar>
      <AppBar.Toolbar class="grid-cols-[auto_auto]">
        <AppBar.Headline>
          <p class="text-2xl text-center">
            {title(activeView)} Mode
          </p>
        </AppBar.Headline>
        <AppBar.Trail>
          <button
            type="button"
            class={[
              'btn-icon hover:preset-tonal',
              activeView === 'search' && 'preset-tonal-primary',
            ]}
            onclick={() => (activeView = 'search')}
            ><Search class="size-6" /></button
          >
          <button
            type="button"
            class={[
              'btn-icon hover:preset-tonal',
              activeView === 'settings' && 'preset-tonal-primary',
            ]}
            onclick={() => (activeView = 'settings')}
            ><Settings2 class="size-6" /></button
          >
          <button
            type="button"
            class={[
              'btn-icon hover:preset-tonal',
              activeView === 'login' && 'preset-tonal-primary',
            ]}
            onclick={() => (activeView = 'login')}
            ><LogIn class="size-6" /></button
          >
        </AppBar.Trail>
      </AppBar.Toolbar>
    </AppBar>
  </header>
  <!-- Main -->
  <main>
    {#if activeView === viewModes[0]}
      <SearchDictionary />
    {:else if activeView === viewModes[1]}
      <Settings />
    {:else}
      <Login onSuccess={() => (activeView = 'search')} />
    {/if}
  </main>
  <!-- Footer
  <footer class="border-t border-surface-300-700 bg-surface-50-950 p-2">
    <div class="mx-auto flex w-full max-w-xl justify-center gap-2">
      <button
        type="button"
        class={[
          'btn flex-1',
          activeView === 'search' ? 'preset-filled-primary' : 'preset-tonal',
        ]}
        onclick={() => (activeView = 'search')}
      >
        <Search class="size-4" /> Search
      </button>
      <button
        type="button"
        class={[
          'btn flex-1',
          activeView === 'settings' ? 'preset-filled-primary' : 'preset-tonal',
        ]}
        onclick={() => (activeView = 'settings')}
      >
        <Settings2 class="size-4" /> Settings
      </button>
    </div>
  </footer> -->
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
