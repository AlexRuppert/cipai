<script lang="ts">
  import { createTypedText } from '@/lib/search/typed-text'
  import { hotkey } from '@/lib/shortcuts'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import Search from '@lucide/svelte/icons/search'
  import X from '@lucide/svelte/icons/x'
  import type { Snippet } from 'svelte'
  interface Props extends CustomElement {
    placeholder: string
    searchQuery: string
    coloredBorder?: boolean
    /** Also called with an empty query as soon as the field is emptied. */
    onSubmit: (query: string) => void
    /** Called on each change, but not for half-typed Hanzi of an input method. */
    onType?: (query: string) => void
    /** Called when the user leaves the field. */
    onLeave?: () => void
    /** Controls inside the box: above the text on phones, else before it. */
    leading?: Snippet
    /** Before the text on phones too, which saves a line. */
    isLeadingInline?: boolean
    /** Phones search with the keyboard, so that the text gets the space of the icon. */
    withoutIconOnPhones?: boolean
    /** A button or number at the end of the text. */
    trailing?: Snippet
  }
  let {
    placeholder,
    searchQuery = $bindable(''),
    class: className,
    coloredBorder = false,
    onSubmit,
    onType,
    onLeave,
    leading,
    isLeadingInline = false,
    withoutIconOnPhones = false,
    trailing,
    ...rest
  }: Props = $props()

  const roundedClass = $derived(
    leading && !isLeadingInline
      ? 'rounded-3xl sm:rounded-full'
      : 'rounded-full',
  )

  let input = $state<HTMLInputElement>()

  const typedText = createTypedText((text) => {
    if (text) onType?.(text)
    else onSubmit('')
  })

  function submit(event: SubmitEvent) {
    event.preventDefault()
    // closes the on-screen keyboard
    input?.blur()
    onSubmit(searchQuery)
  }

  function clear() {
    searchQuery = ''
    onSubmit('')
    input?.focus()
  }
</script>

<div class={['relative w-full max-w-2xl mx-auto p-0.5', className]} {...rest}>
  <span
    class={[
      roundedClass,
      'absolute inset-0 bg-linear-120 from-violet-600 via-violet-600 to-pink-500 transition-opacity duration-200 motion-reduce:transition-none',
      !coloredBorder && 'opacity-0',
    ]}
    aria-hidden="true"
  ></span>
  <form
    role="search"
    onsubmit={submit}
    class={[
      roundedClass,
      'relative flex sm:flex-row sm:items-center bg-surface-50-950 ring-inset transition-shadow duration-150 focus-within:ring-2 focus-within:ring-primary-500 motion-reduce:transition-none',
      isLeadingInline ? 'items-center' : 'flex-col',
      leading && 'px-1',
      leading && !isLeadingInline && 'pt-1 sm:pt-0',
      !coloredBorder && 'ring-1 ring-surface-300-700',
    ]}
  >
    {@render leading?.()}
    <div class="flex h-11 min-w-0 grow items-center">
      <button
        type="submit"
        class={[
          'flex h-full w-11 shrink-0 items-center justify-center opacity-60',
          withoutIconOnPhones && 'max-sm:sr-only',
        ]}
        aria-label="Search"
      >
        <Search class="size-4" />
      </button>
      <input
        bind:this={input}
        class={[
          'h-full min-w-0 grow border-0 bg-transparent p-0 text-base focus:ring-0 [&::-webkit-search-cancel-button]:hidden',
          withoutIconOnPhones && 'max-sm:pl-2',
        ]}
        type="search"
        enterkeyhint="search"
        autocapitalize="off"
        autocomplete="off"
        autocorrect="off"
        spellcheck="false"
        aria-label={placeholder}
        {...hotkey('/')}
        {placeholder}
        bind:value={searchQuery}
        oninput={(event) => typedText.input(event.currentTarget.value)}
        oncompositionstart={(event) =>
          typedText.compositionStart(event.currentTarget.value)}
        oncompositionend={(event) =>
          typedText.compositionEnd(event.currentTarget.value)}
        onblur={(event) => {
          typedText.compositionEnd(event.currentTarget.value)
          onLeave?.()
        }}
      />
      {#if searchQuery}
        <button
          type="button"
          class="flex h-full w-11 shrink-0 items-center justify-center opacity-60"
          aria-label="Clear search"
          onclick={clear}
        >
          <X class="size-4" />
        </button>
      {/if}
      {@render trailing?.()}
    </div>
  </form>
</div>
