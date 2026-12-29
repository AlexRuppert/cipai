<!-- The line above rows to pick from: searches them, and often names a new one. -->
<script lang="ts">
  import Search from '@lucide/svelte/icons/search'

  interface Props {
    query: string
    placeholder: string
    /** What it searches, for screen readers. */
    label: string
  }
  let { query = $bindable(), placeholder, label }: Props = $props()
</script>

<div class="flex min-w-0 items-center gap-2">
  <Search class="size-4 shrink-0 opacity-60" />
  <input
    class="input h-11 min-w-0 flex-1 text-base"
    bind:value={query}
    {placeholder}
    aria-label={label}
    maxlength="100"
    autocomplete="off"
    enterkeyhint="done"
  />
</div>
