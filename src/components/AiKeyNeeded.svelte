<!-- Why an action of AI does nothing yet. -->
<script lang="ts">
  import { push } from 'svelte-spa-router'

  interface Props {
    onLeave?: () => void
  }
  let { onLeave }: Props = $props()
</script>

<div class="animate-rise-in flex flex-wrap items-center gap-x-2" role="status">
  <p class="text-sm opacity-70">Asking AI needs a key from you.</p>
  <button
    type="button"
    class="h-11 px-2 text-sm text-primary-400"
    onclick={() => {
      onLeave?.()
      push('/settings')
    }}
  >
    Open settings
  </button>
</div>
