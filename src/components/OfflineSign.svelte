<!-- Says in the footer that there is no connection. What waits for one is sent as soon as it is back. -->
<script lang="ts">
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import CloudOff from '@lucide/svelte/icons/cloud-off'
  import { prefersReducedMotion } from 'svelte/motion'
  import { online } from 'svelte/reactivity/window'
  import { slide } from 'svelte/transition'

  const isOffline = $derived(online.current === false)

  function sendWaiting() {
    FlashcardsApi.sendUnsent()
      // when nothing waits any more, and later, because it is not needed now
      .then(() => new Promise((resolve) => setTimeout(resolve, 3000)))
      .then(() => import('@/lib/flashcard/prepare-offline'))
      .then(({ prepareOffline }) => prepareOffline())
      .catch(() => {})
    // later, so that the app starts with less code
    import('@/stores/training')
      .then(({ sendTraining }) => sendTraining())
      .catch(() => {})
  }

  /** An app that was asleep may miss that the connection came back. */
  function handleReturn() {
    if (document.visibilityState === 'visible' && navigator.onLine)
      sendWaiting()
  }

  sendWaiting()
</script>

<svelte:window ononline={sendWaiting} />
<svelte:document onvisibilitychange={handleReturn} />

<div role="status">
  {#if isOffline}
    <p
      class="flex items-center justify-center gap-1.5 pt-1.5 text-xs text-amber-300"
      transition:slide={{ duration: prefersReducedMotion.current ? 0 : 150 }}
    >
      <CloudOff class="size-3.5" />
      No connection
    </p>
  {/if}
</div>
