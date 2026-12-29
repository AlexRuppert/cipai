<!-- Why AI has not answered: there is no key, or it failed. Empty if neither is so. -->
<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import type { AiStatus } from '@/stores/ai-answers'
  import { llmApiKey } from '@/stores/app'
  import { openAiKey } from '@/stores/links'
  import type { Snippet } from 'svelte'

  interface Props {
    status: AiStatus | undefined
    class?: CustomElement['class']
    /** Closes the dialog around it before the settings open. */
    onLeave?: () => void
    /** Buttons after the error. */
    children?: Snippet
  }
  let { status, class: className, onLeave, children }: Props = $props()
</script>

{#if status?.needsKey}
  <!-- the key may have been added since -->
  {#if !llmApiKey.value}
    <div
      class={['animate-rise-in flex flex-wrap items-center gap-x-2', className]}
      role="status"
    >
      <p class="text-sm opacity-70">Asking AI needs a key from you.</p>
      <button
        type="button"
        class="h-11 px-2 text-sm text-primary-400"
        onclick={() => {
          onLeave?.()
          openAiKey()
        }}
      >
        Open settings
      </button>
    </div>
  {/if}
{:else if status?.error}
  <div
    class={[
      'animate-rise-in flex flex-wrap items-center gap-x-2 text-sm text-error-100',
      !children && 'pb-2',
      className,
    ]}
    role="alert"
  >
    <p class="min-w-0 flex-1">{status.error}</p>
    {@render children?.()}
  </div>
{/if}
