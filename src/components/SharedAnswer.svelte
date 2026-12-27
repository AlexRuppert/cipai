<!-- What AI says about a character for everyone: one line that folds out. -->
<script lang="ts">
  import type { CharacterDto } from '@/server/api/dictionary/characters/characters.schema'
  import { llmApiKey } from '@/stores/app'
  import type { SharedAnswer } from '@/stores/character-aids'
  import RotateCw from '@lucide/svelte/icons/rotate-cw'
  import Trash2 from '@lucide/svelte/icons/trash-2'
  import type { Snippet } from 'svelte'
  import AiKeyNeeded from './AiKeyNeeded.svelte'
  import Disclosure from './Disclosure.svelte'
  import { aiBadge } from './InfoCard.svelte'
  import LoadingBar from './LoadingBar.svelte'

  interface Props {
    character: CharacterDto.Output.Get
    answers: SharedAnswer
    /** The line; null if there is no answer yet. */
    text: string | null
    /** Whether it starts open. */
    open?: boolean
    againLabel: string
    deleteLabel: string
    children?: Snippet
  }
  let {
    character,
    answers,
    text,
    open = false,
    againLabel,
    deleteLabel,
    children,
  }: Props = $props()

  const status = $derived(answers.stateOf(character))
</script>

{#snippet iconButton(label: string, Icon: typeof Trash2, onclick: () => void)}
  <button
    type="button"
    class="btn-icon size-11 shrink-0"
    aria-label={label}
    title={label}
    disabled={status?.isLoading}
    {onclick}
  >
    <Icon class="size-4 opacity-60" />
  </button>
{/snippet}

<div class="relative">
  {#if status?.isLoading}<LoadingBar />{/if}
  {#if text}
    <hr class="hr" />
    <Disclosure {open} class="leading-snug wrap-anywhere">
      {#snippet summary()}
        {@render aiBadge()}
        {text}
      {/snippet}
      {@render children?.()}
      <div class="flex justify-end">
        {@render iconButton(againLabel, RotateCw, () => answers.ask(character))}
        {@render iconButton(deleteLabel, Trash2, () =>
          answers.remove(character),
        )}
      </div>
    </Disclosure>
  {/if}
  {#if status?.needsKey && !llmApiKey.value}
    <div class="px-2"><AiKeyNeeded /></div>
  {:else if status?.error}
    <p class="animate-rise-in px-2 pb-2 text-sm text-error-100" role="alert">
      {status.error}
    </p>
  {/if}
</div>
