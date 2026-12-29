<!-- The last row of a picker: creates what was typed. It submits the form around it, as Enter does. -->
<script lang="ts">
  import Plus from '@lucide/svelte/icons/plus'

  interface Props {
    name: string
    isDisabled?: boolean
  }
  let { name, isDisabled = false }: Props = $props()
</script>

<button
  type="submit"
  class="flex min-h-11 w-full min-w-0 items-center gap-2 px-2 text-left text-primary-400 disabled:opacity-50"
  disabled={isDisabled}
>
  <Plus class="size-4 shrink-0" />
  <span class="min-w-0 truncate">Create “{name}”</span>
</button>
