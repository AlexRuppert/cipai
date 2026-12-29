<!-- What AI says about a character for everyone: one line that folds out. -->
<script lang="ts">
  import type { CharacterDto } from '@/server/api/dictionary/characters/characters.schema'
  import type { SharedAnswer } from '@/stores/character-aids'
  import type { Snippet } from 'svelte'
  import AiAnswerActions from './AiAnswerActions.svelte'
  import AiProblem from './AiProblem.svelte'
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
        <AiAnswerActions
          {againLabel}
          {deleteLabel}
          isBusy={status?.isLoading}
          onAgain={() => answers.ask(character)}
          onDelete={() => answers.remove(character)}
        />
      </div>
    </Disclosure>
  {/if}
  <AiProblem {status} class="px-2" />
</div>
