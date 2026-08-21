---
applyTo:
  - 'src/components/**/*.svelte'
description: Component authoring conventions for Svelte 5 runes mode, type safety, and Skeleton UI integration. Ensures all components follow Props interface patterns, avoid `any` types, and use Skeleton framework components.
---

# Svelte Component Instructions

## Props Interface (Required)

All components **must** have an explicit `Props` interface with full type coverage:

```ts
interface Props extends CustomElement {
  value: string
  onSubmit?: (value: string) => void | Promise<void>
  disabled?: boolean
}

let {
  value,
  onSubmit,
  disabled = false,
  class: className,
  ...rest
}: Props = $props()
```

**Never do:**

- ❌ `let value: any`
- ❌ `let { ...rest }: any`
- ❌ Props interface with `any` for optional fields

## Skeleton UI Components

If building UI elements, **always check if Skeleton provides it first**:

- Menu, Popover, Portal, AppBar, Navigation, Toast, Drawer, Modal, etc.
- Never rebuild buttons, modals, menus, or dropdowns.
- Follow existing Skeleton integration patterns from [src/components/CopyButton.svelte](../src/components/CopyButton.svelte) and [src/components/TagsPicker.svelte](../src/components/TagsPicker.svelte).

**Example: Menu with Portal pattern**

```svelte
<script lang="ts">
  import { Menu, Portal } from '@skeletonlabs/skeleton-svelte'

  interface Props extends CustomElement {
    items: { id: string; label: string }[]
    onSelect?: (id: string) => void
  }

  let { items, onSelect, class: className, ...rest }: Props = $props()
</script>

<Menu onSelect={({ value }) => onSelect?.(value)}>
  <Menu.Trigger class={['btn', className]} {...rest}>
    Open Menu
  </Menu.Trigger>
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

## State & Reactivity

- **$state**: Local mutable state with explicit types:
  ```ts
  let selectedValue = $state<string>('')
  let elementRef = $state<HTMLDivElement>()
  ```
- **$derived**: Computed/filtered values:
  ```ts
  let visibleItems = $derived(items.filter((i) => i.visible))
  ```
- **$effect**: Side effects only (listeners, subscriptions):
  ```ts
  $effect(() => {
    if (value) {
      onValueChange?.(value)
    }
  })
  ```

## Event Handling

- ✅ Use `onclick`, `onchange`, `onsubmit` (attributes)
- ✅ Use callback props: `onSave?: (value: Value) => void | Promise<void>`
- ❌ Never use `on:click`, `on:submit` directives
- ❌ Never use `createEventDispatcher()`

## Type Safety Rules

1. **No `any` types** – Use specific types, generics, or `unknown` with guards:

   ```ts
   // ❌ Bad
   let data: any = await fetch(url).then((r) => r.json())

   // ✅ Good
   interface ApiResponse {
     items: Item[]
   }
   let data = $state<ApiResponse | null>(null)
   ```

2. **Callback functions must be typed**:

   ```ts
   // ❌ Bad
   onHandle?: (data: any) => any

   // ✅ Good
   onHandle?: (data: Item) => Promise<void>
   ```

3. **Generics for reusable components**:
   ```ts
   interface Props<T> extends CustomElement {
     items: T[]
     onSelect?: (item: T) => void
   }
   ```

## What NOT to Do

- ❌ Use legacy `on:` directives (`on:click`, `on:submit`)
- ❌ Declare reactive variables with bare `let` (`let x = value`)
- ❌ Import or use `onMount`, `onDestroy`, `tick`
- ❌ Use `createEventDispatcher()` or event forwarding
- ❌ Use `<slot />` without named slots/snippets
- ❌ Import legacy lifecycle imports or tweens
- ❌ Use `any` type annotations
- ❌ Mutate props directly
- ❌ Access `window` or `localStorage` outside `$effect.pre()` guards

## Composition & Slots

Use snippets for composition instead of legacy slots:

```ts
interface Props {
  children?: Snippet
}

let { children }: Props = $props()
```

```svelte
{@render children?.()}
```

## Component Size & Organization

- Keep components focused: one primary responsibility
- Extract sub-logic into separate files (hooks, utils) if component exceeds ~150 lines
- Use `src/lib/` for shared utilities, not component-internal files
