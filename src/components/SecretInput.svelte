<!-- A field for something secret, with a button to see it. -->
<script lang="ts">
  import Eye from '@lucide/svelte/icons/eye'
  import EyeOff from '@lucide/svelte/icons/eye-off'

  interface Props {
    value: string
    /** What it is, inside a sentence: "password". */
    name: string
    placeholder: string
    /** If no label is around it. */
    label?: string
    autocomplete?: 'off' | 'current-password'
    onblur?: () => void
  }
  let {
    value = $bindable(),
    name,
    placeholder,
    label,
    autocomplete = 'off',
    onblur,
  }: Props = $props()

  let isShown = $state<boolean>(false)
  const action = $derived(`${isShown ? 'Hide' : 'Show'} ${name}`)
</script>

<div class="flex gap-2">
  <input
    class="input h-11 text-base"
    type={isShown ? 'text' : 'password'}
    aria-label={label}
    {autocomplete}
    {placeholder}
    bind:value
    {onblur}
  />
  <button
    class="btn-icon size-11 shrink-0 hover:preset-tonal"
    type="button"
    title={action}
    aria-label={action}
    onclick={() => (isShown = !isShown)}
  >
    {#if isShown}
      <EyeOff class="size-4" />
    {:else}
      <Eye class="size-4" />
    {/if}
  </button>
</div>
