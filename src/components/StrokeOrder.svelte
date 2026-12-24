<!-- How a character is written, with a switch to the traditional form if it differs. -->
<script lang="ts">
  import { LocalDictionaryApi } from '@/lib/api/dictionary'
  import StrokeBoard from './StrokeBoard.svelte'

  interface Props {
    char: string
    trad: string
  }
  let { char, trad }: Props = $props()

  let isTraditional = $state<boolean>(false)
  const shown = $derived(isTraditional ? trad : char)
  const other = $derived(isTraditional ? char : trad)
</script>

{#snippet otherForm()}
  {#if other !== shown}
    <button
      type="button"
      class="btn preset-tonal h-11 min-w-11 px-2 text-2xl"
      aria-label={isTraditional ? 'Show simplified' : 'Show traditional'}
      onclick={() => (isTraditional = !isTraditional)}
    >
      {other}
    </button>
  {/if}
{/snippet}

{#snippet message(text: string)}
  <div class="flex flex-col items-center gap-3 px-2 py-6 text-center text-sm">
    <p class="opacity-70" role="status">{text}</p>
    {@render otherForm()}
  </div>
{/snippet}

{#key shown}
  <svelte:boundary>
    {const strokes = $derived(await LocalDictionaryApi.getStrokes(shown))}
    {#if strokes}
      <StrokeBoard {strokes} {otherForm} />
    {:else if strokes === null}
      {@render message(`There is no stroke order for ${shown} yet.`)}
    {:else}
      {@render message('The strokes could not be loaded.')}
    {/if}
    {#snippet pending()}
      <!-- about as high as the board, so that little moves when it appears -->
      <div class="h-74" aria-busy="true"></div>
    {/snippet}
    {#snippet failed()}
      {@render message('The strokes could not be loaded.')}
    {/snippet}
  </svelte:boundary>
{/key}
