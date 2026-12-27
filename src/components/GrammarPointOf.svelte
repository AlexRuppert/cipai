<!-- The text of a grammar point by its id. Import it only when it is needed: it brings all texts. -->
<script lang="ts">
  import { entryOf } from '@/lib/grammar/catalogue'
  import { grammarPoints } from '@/lib/grammar/points'
  import GrammarDetails from './GrammarDetails.svelte'

  interface Props {
    id: string
    onOpen: (id: string) => void
  }
  let { id, onOpen }: Props = $props()

  const point = $derived(grammarPoints.get(id))
  const entry = $derived(entryOf(id))

  /** Another point may have been scrolled. */
  const showTop = (content: HTMLElement) =>
    content.parentElement?.scrollTo({ top: 0 })
</script>

{#key id}
  {#if point && entry}
    <div {@attach showTop}><GrammarDetails {point} {entry} {onOpen} /></div>
  {/if}
{/key}
