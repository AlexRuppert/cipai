---
applyTo:
  - 'src/**/*.svelte'
description: Svelte 5 and Skeleton UI conventions for components and views.
---

# Svelte instructions

`bun run verify` already rejects `any`, `on:` directives, `<slot>`, misspelled
props, `onMount`/`onDestroy`, `createEventDispatcher`, and runtime imports of
server code. The rules below need judgment.

## Props

Components that forward HTML attributes extend `CustomElement`; others declare a
plain `Props` interface.

```svelte
<script lang="ts">
  import type { CustomElement } from '@/lib/svelte.svelte'

  interface Props extends CustomElement {
    value: string
    onSave?: (value: string) => void | Promise<void>
  }

  let { value, onSave, class: className, ...rest }: Props = $props()
</script>

<div class={['card', className]} {...rest}></div>
```

- Pass results up through typed callback props. Do not mutate props.
- Use snippets for composition.
- Import only types from `@/server`.

## State

- `$state` for mutable local state, `$derived` for anything computable from it.
- `$effect` is a last resort for side effects. Its body should only call
  functions, and never maintain a value that could be `$derived`.
- Shared state uses `writable` and `.value` from
  [svelte.svelte.ts](../../src/lib/svelte.svelte.ts); see
  [src/stores](../../src/stores).

## Mobile Safari

The app is mostly used on iPhones, installed on the home screen.

- Design for a narrow touch screen first. Nothing may depend on hover.
- Keep the font size of inputs at 16px or more; Safari zooms the page otherwise.
- Before using a newer CSS feature or browser API, read
  [Safari on iOS](../../docs/technical-guide.md#safari-on-ios).

## Skeleton UI

Check the [component index](../skeleton/README.md) before building a control, and
open only the page you need. Existing examples:

| Component | Example |
| --- | --- |
| Menu in a list | [CopyButton.svelte](../../src/components/CopyButton.svelte) |
| Popover in a list | [AddToLibraryButton.svelte](../../src/components/AddToLibraryButton.svelte) |
| Single popover | [App.svelte](../../src/App.svelte) |
| Segmented control | [SearchModeSwitch.svelte](../../src/components/SearchModeSwitch.svelte) |
| Toast | `toaster` from [Toaster.svelte](../../src/components/Toaster.svelte) |

Popovers and menus in lists must use
[LazyPopup.svelte](../../src/components/LazyPopup.svelte), which creates them on the first
tap. Skeleton does work for every closed popup, and a card has about six of them: without
this, scrolling the library takes a third longer.

Lists of cards use a virtual list for speed. Fix or configure it; do not replace it
with an `{#each}`. Test it also with one or two cards that fit the screen and then
grow. The list destroys rows that are scrolled away, so keep changes in the parent's
data, not only in the row's state.

Shared parts, so that the same thing looks the same on every screen:

| Component | Use |
| --- | --- |
| [Notice](../../src/components/Notice.svelte) | Nothing to show, or loading failed, with one way on |
| [WordLines](../../src/components/WordLines.svelte) | A word in a list |
| [AddableWord](../../src/components/AddableWord.svelte) | A word in a list that can be added |
| [FilterChip](../../src/components/FilterChip.svelte) | A choice that is on or off; not for switching views |
| [TagFilter](../../src/components/TagFilter.svelte) | Limits words to any or all of some tags |
| [SearchModeSwitch](../../src/components/SearchModeSwitch.svelte) | Switches between two views of a screen |
| [BottomSheet](../../src/components/BottomSheet.svelte) | A dialog with choices |
| [FormDialog](../../src/components/FormDialog.svelte) | A dialog to type in; the only one that a menu may open besides ConfirmDialog, because a menu closes other dialogs that it opens |

## Look

- Secondary actions inside cards and lists, such as edit, remove or "More actions", are plain
  icons (`btn-icon size-11` with a faded icon): no box, circle or red behind them. Filled red
  is only for the button that finally deletes.
- Corners are `rounded-lg` like the cards. The theme's own radii are far rounder; change them in
  [app.css](../../src/app.css), not in each component.
- Next to text, align an icon by its visual weight, not only by its box.

## Size

Keep one responsibility per component. Above roughly 150 lines, move logic that
does not need the DOM into `src/lib`, where it can be tested.
