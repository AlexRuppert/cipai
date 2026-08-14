# Svelte 5 project instructions

## Stack

- Use Svelte 5 with TypeScript and runes mode.
- Use Svelte syntax and SvelteKit conventions already present in this repository.
- Before adding a dependency, prefer the platform, Svelte primitives, or an existing dependency.

## Reactivity

- Use `$state` for local reactive state, `$derived` for derived values, and `$effect` only for imperative side effects.
- Do not use legacy Svelte 4 reactivity (`let` as implicit reactive state, `$:`, `on:` directives, `createEventDispatcher`) in new or modified code unless the surrounding file is explicitly legacy.
- Only use event attributes, e.g. `onclick={handleClick}`, not `on:click={handleClick}`.
- Use callback props for component events, e.g. `onSave?: (value: Value) => void`; do not introduce event dispatchers.

## Components

- Keep components small and typed. Define explicit `Props` interfaces.
- Use `$props()` to read props. Use snippets rather than legacy slots for new composition APIs.
- Preserve SSR safety: browser-only APIs (`window`, `document`, `localStorage`) may run only in browser-safe code.
- Do not mutate props. Keep state ownership clear.

## Paths

- [./skeleton-ui-llm.txt](./skeleton-ui-llm.txt) skeleton ui framework is documented here
