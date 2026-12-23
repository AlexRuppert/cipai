<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'
  import { Search } from '@lucide/svelte'
  interface Props extends CustomElement {
    placeholder: string
    searchQuery: string
    coloredBorder?: boolean
    onSubmit: (query: string) => void
  }
  let {
    placeholder,
    searchQuery = $bindable(''),
    class: className,
    coloredBorder = false,
    onSubmit,
    ...rest
  }: Props = $props()
</script>

<div
  class={[
    'grid grid-cols-[1fr_auto] items-center gap-2 w-full max-w-sm md:max-w-xl mx-auto',
    className,
  ]}
  {...rest}
>
  <div class="relative w-full grow">
    <Search
      class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 opacity-60"
    />
    <div
      class={[
        'w-full justify-center grow',
        coloredBorder &&
          'p-0.5 bg-linear-120  from-violet-600 via-violet-600 to-pink-500 rounded-full',
      ]}
    >
      <input
        class={['pl-10 input h-10 ', coloredBorder && 'ring-0  h-9!']}
        type="search"
        {placeholder}
        bind:value={searchQuery}
        onkeypress={(e) => {
          if (e.key === 'Enter') {
            onSubmit(searchQuery)
          }
        }}
      />
    </div>
  </div>
  <button
    class="btn btn-icon size-10 preset-tonal shrink-0"
    onclick={() => {
      onSubmit(searchQuery)
    }}
  >
    <Search></Search>
  </button>
</div>
