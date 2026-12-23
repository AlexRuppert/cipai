# Svelte 5 project instructions

## Stack

- Use Svelte 5 with TypeScript and runes mode.
- This is a Vite single-page app using `svelte-spa-router`, not SvelteKit. Follow the Svelte conventions already present in this repository.
- Before adding a dependency, prefer the platform, Svelte primitives, or an existing dependency.
- **Use Skeleton UI components** (`@skeletonlabs/skeleton`) for UI elements—Menu, Popover, Portal, AppBar, Navigation, Toast. Do NOT rebuild UI elements that Skeleton provides.

## DB and Migrations

- Use Drizzle ORM for database interactions.
- DO NOT write any migrations, this is automatically handled by the ORM drizzle-kit, just don't do it!

## Reactivity

- Use `$state` for local reactive state, `$derived` for derived values, and `$effect` only for imperative side effects.
- Do not use legacy Svelte 4 reactivity (`let` as implicit reactive state, `$:`, `on:` directives, `createEventDispatcher`, `createAnimation`, `tweened`, `spring`) in new or modified code unless the surrounding file is explicitly legacy.
- Only use event attributes, e.g. `onclick={handleClick}`, not `on:click={handleClick}`.
- Use callback props for component events, e.g. `onSave?: (value: Value) => void`; do not introduce event dispatchers.

## TypeScript & Type Safety

- **Avoid `any` types.** Replace with specific types or generics:
  - Use `unknown` for truly unknowable values, then type-guard.
  - Use generics: `T`, `Record<string, T>`, `Partial<Type>`, etc.
  - For API responses, define proper `interface` or `type`.
- All component `Props` interfaces must be explicit and fully typed (no `any` for optional props).
- Use `CustomElement` base type from [src/lib/svelte.svelte.ts](src/lib/svelte.svelte.ts) for spreading HTML attributes in components:
  ```ts
  interface Props extends CustomElement {
    value: string
    colors?: string[]
  }
  ```
- For derived/callback props, use specific function signatures, not `any`:
  ```ts
  onAssignTags?: (tags: Tag[]) => void | Promise<void>
  ```

## Components

- Keep components small and typed. Define explicit `Props` interfaces.
- Use `$props()` to read props. Use snippets rather than legacy slots for new composition APIs.
- Preserve SSR safety: browser-only APIs (`window`, `document`, `localStorage`) may run only in browser-safe code.
- Do not mutate props. Keep state ownership clear.
- **Skeleton UI integration pattern:**
  ```ts
  // Menu with Portal (pattern from CopyButton.svelte)
  <Menu onSelect={({ value }) => handleSelect(value)}>
    <Menu.Trigger class={['btn p-2', className]}>Trigger</Menu.Trigger>
    <Portal>
      <Menu.Positioner>
        <Menu.Content>
          {#each items as item}
            <Menu.Item value={item.id}>
              <Menu.ItemText>{item.label}</Menu.ItemText>
            </Menu.Item>
          {/each}
        </Menu.Content>
      </Menu.Positioner>
    </Portal>
  </Menu>
  ```

## Svelte 5 Runes — What NOT to Do

- ❌ DO NOT use `on:click`, `on:submit`, `on:change`—use `onclick`, `onsubmit`, `onchange`.
- ❌ DO NOT use `let foo = value; $: foo = newValue;` — use `let foo = $state(value)` + assignment.
- ❌ DO NOT use `createEventDispatcher()` — use callback props instead.
- ❌ DO NOT use `<slot />` alone — use snippets for composition.
- ❌ DO NOT import `onMount`, `onDestroy` — use `$effect` instead.
- ❌ DO NOT declare reactive variables with plain `let` — use `let varName = $state(initial)`.

## $state, $derived, $effect Patterns

- **$state**: Mutable local state, including ref types:
  ```ts
  let searchResults = $state<FlashcardGetResult[]>([])
  let containerElement = $state<HTMLDivElement>()
  ```
- **$derived**: Filtered, mapped, or computed values:
  ```ts
  let filteredComponents = $derived(
    character.components.filter((c) => c.type !== 'deleted'),
  )
  let menuOptions = $derived.by(() => [...DEFAULT_OPTIONS, ...options])
  ```
- **$effect**: Side effects only (fetch, subscriptions, DOM manipulation):

  ```ts
  $effect(() => {
    if (value) {
      const { h, s, l } = hexToHsl(value)
      _color = { hue: h, saturation: s, alpha: 100 }
    }
  })
  ```

  avoid $effect as much as possible, and if necessary only call functions, don't do anything more than calling functions there!

## Paths

- [./skeleton-ui-llm.txt](./skeleton-ui-llm.txt) skeleton ui framework is documented here
