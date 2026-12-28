<!-- An icon on a card, where Lucide's component would take half of the time to create the card. -->
<script lang="ts">
  import { CARD_ICONS, type CardIconName } from '@/lib/flashcard/card-icons'
  import type { CustomElement } from '@/lib/svelte.svelte'

  interface Props {
    name: CardIconName
    class?: CustomElement['class']
    /** If nothing next to it says the same. */
    label?: string
  }
  let { name, class: className, label }: Props = $props()
</script>

<svg
  viewBox="0 0 24 24"
  width="24"
  height="24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
  class={className}
  role={label && 'img'}
  aria-label={label}
  aria-hidden={!label}
>
  <path d={CARD_ICONS[name]} />
</svg>
