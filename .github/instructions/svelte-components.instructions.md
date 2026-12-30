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
- A class with state that outlives its screen, such as [CardList](../../src/lib/flashcard/card-list.svelte.ts), needs getters
  instead of `$derived`, which ends with the screen that created it. Only `bun run ui` shows this, as the warning `derived_inert`.

## Keys

Give a button its key with `hotkey('P', title)` from [shortcuts.ts](../../src/lib/shortcuts.ts), or the `key` or `keys` prop of a shared button, never
with a new `keydown` handler. [Hotkeys.svelte](../../src/components/Hotkeys.svelte) presses the first visible, enabled button with the key and shows it after a tap
on Alt, so both always agree. Only a key without a button, such as the arrows between words, needs `shortcutKey`; if it has a button after all, mark that with `keyHint`.
`MainButton` has Space by itself: use Enter on a screen that scrolls or where it starts a request to AI.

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

Icons that every card shows use [CardIcon.svelte](../../src/components/CardIcon.svelte), because the components of Lucide
take much of the time to create a card. Everywhere else, also in popups of cards, use Lucide.

Do not nest menus: a submenu always opens sideways and does not fit on a phone. Switch the items of the same menu instead, as
[FlashcardMenu.svelte](../../src/components/FlashcardMenu.svelte) does.

Lists of cards use a virtual list for speed. Fix or configure it; do not replace it
with an `{#each}`. Test it also with one or two cards that fit the screen and then
grow. The list destroys rows that are scrolled away, so keep changes in the parent's
data, not only in the row's state.

Shared parts, so that the same thing looks the same on every screen. Before writing markup for a
word, sentence, list or fold-out, find where the app shows the same already and use that part. If it
exists only as markup, extract it instead of writing a second version.

| Component | Use |
| --- | --- |
| [TextDisplay](../../src/components/TextDisplay.svelte) | Hanzi with pinyin and tone colors; a tap opens the character |
| [ChineseWord](../../src/components/ChineseWord.svelte) | A small word with pinyin and tone colors inside a sentence; a tap opens its card |
| [SentenceLine](../../src/components/SentenceLine.svelte) | Every sentence with its translation, to hear, copy or search; through [GrammarSentence](../../src/components/GrammarSentence.svelte) if its words are marked, else through [ExampleSentence](../../src/components/ExampleSentence.svelte), which finds them |
| `definitionsElement`, `wordDisplay`, `aiBadge` in [InfoCard](../../src/components/InfoCard.svelte) | Meanings, headword and AI mark |
| [WordPopup](../../src/components/WordPopup.svelte) | Makes a word open its card; every dictionary word named on a screen should |
| [Disclosure](../../src/components/Disclosure.svelte) | A line of a card that folds out |
| [Notice](../../src/components/Notice.svelte) | Nothing to show, or loading failed, with one way on |
| [WordLines](../../src/components/WordLines.svelte) | A word in a list |
| [AddableWord](../../src/components/AddableWord.svelte) | A word in a list that can be added |
| [NamedWord](../../src/components/NamedWord.svelte) | A word that AI named, which the dictionary may lack |
| [SharedAnswer](../../src/components/SharedAnswer.svelte) | What AI says about a character for everyone, with asking again and deleting |
| [NewWordActions](../../src/components/NewWordActions.svelte) | The buttons below a list of new words: tags, add, and mark as known |
| [GrammarNote](../../src/components/GrammarNote.svelte), [WordInText](../../src/components/WordInText.svelte) | What AI says about a grammar pattern, and about a word in a text |
| [NewWords](../../src/components/NewWords.svelte) | The words of a sentence that are not in the library, to add with one tap; for every screen that brings new words |
| [ChipSection](../../src/components/ChipSection.svelte), [TagChips](../../src/components/TagChips.svelte) | A titled group of chips or a switch, with the same gaps for both, and tags as chips |
| [DisplayButton](../../src/components/DisplayButton.svelte), [PinyinButton](../../src/components/PinyinButton.svelte) | Switches how Chinese is shown, as in the reader |
| [FilterChip](../../src/components/FilterChip.svelte) | A choice that is on or off; not for switching views |
| [Dial](../../src/components/Dial.svelte) | Buttons in a quarter circle under the thumb, on phones; change its shapes for all screens in [dial.ts](../../src/lib/dial.ts) |
| [TrainingStep](../../src/components/TrainingStep.svelte), [AnswerOptions](../../src/components/AnswerOptions.svelte), [GapSentence](../../src/components/GapSentence.svelte), [TileOrder](../../src/components/TileOrder.svelte) | A question of a training: its layout, the choices, a missing word, and tiles to put in order |
| [AnswerOption](../../src/components/AnswerOption.svelte), [AnswerBox](../../src/components/AnswerBox.svelte), [RoundResult](../../src/components/RoundResult.svelte) | One choice with its right or wrong mark, the verdict below a question, and the result of a round; keys come from `answerKeys` in [shortcuts.ts](../../src/lib/shortcuts.ts) |
| [MainButton](../../src/components/MainButton.svelte) | The large round button at the bottom of a screen; ignores a double tap |
| [AiAskButton](../../src/components/AiAskButton.svelte), [AiProblem](../../src/components/AiProblem.svelte), [AiAnswerActions](../../src/components/AiAnswerActions.svelte) | Asking AI, a failure or missing key, asking again and deleting; the state comes from `createAnswers` in [ai-answers.ts](../../src/stores/ai-answers.ts) |
| [WritingState](../../src/components/WritingState.svelte) | AI is writing in the background, failed, or could not save |
| [SectionNav](../../src/components/SectionNav.svelte) | The bar at the top of a long screen that opens the list of its sections |
| [SettingsCard](../../src/components/SettingsCard.svelte), [SettingRow](../../src/components/SettingRow.svelte), [SecretInput](../../src/components/SecretInput.svelte) | A group of settings, one setting, and a key or password |
| [TagDialog](../../src/components/TagDialog.svelte), [TagChoice](../../src/components/TagChoice.svelte), [RemovableChip](../../src/components/RemovableChip.svelte) | Creating or changing a tag, choosing tags, and a chip with an X |
| [PopoverCard](../../src/components/PopoverCard.svelte), [PickerSearch](../../src/components/PickerSearch.svelte), [PickerRow](../../src/components/PickerRow.svelte), [PickerCreate](../../src/components/PickerCreate.svelte) | The frame of a popover, and the search, rows and "create" of a picker |
| [UndoLine](../../src/components/UndoLine.svelte) | The last change with "Undo" in a screen or sheet; `offerUndo` in [offer-undo.ts](../../src/lib/offer-undo.ts) does it as a message |
| [TagFilter](../../src/components/TagFilter.svelte) | Limits words to any or all of some tags |
| [SearchModeSwitch](../../src/components/SearchModeSwitch.svelte) | Switches between two views of a screen |
| [SelectionHeader](../../src/components/SelectionHeader.svelte), [SelectionBar](../../src/components/SelectionBar.svelte), [SelectMark](../../src/components/SelectMark.svelte) | Selecting several rows of a list and acting on them |
| [BottomSheet](../../src/components/BottomSheet.svelte) | A dialog with choices |
| [ChoiceSheet](../../src/components/ChoiceSheet.svelte) | A vertical menu to choose one of many |
| [FormDialog](../../src/components/FormDialog.svelte) | A dialog to type in; the only one that a menu may open besides ConfirmDialog, because a menu closes other dialogs that it opens. A BottomSheet needs `isFromMenu` for that |

Buttons that stay at the bottom of a screen get `{@attach keepToastsAbove}` from
[toast-room.ts](../../src/lib/toast-room.ts), so that messages do not cover them.

## Look

- Show the useful content without a tap. A fold-out line shows the content itself, shortened, never
  just a title such as "Explanation"; only details are folded away. Exception: the translation of a sentence in the
  reader stays behind a button, because it gives the text away.
- Headings of a section use the class `heading`, those above the entries of a list `heading-band`, both from
  [app.css](../../src/app.css). Never set text apart only by `opacity` or a shade of gray: on the dark background nobody sees it.
- Accents that say where one is, such as titles, headings and their icons, use the color of the screen: `text-(--screen)`, or
  `bg-(--screen)/14` behind them. A new screen gets its color in [app.css](../../src/app.css). Violet is for AI.
- Keep to few vertical lines: all boxes of a screen share their left and right edge, and all text in and between them
  starts on one line, such as 14px (`pl-3.5`) inside the boxes in [Grammar](../../src/views/Grammar.svelte). Check it with the `edges`
  action of `bun run ui`.
- A control looks like what it does: an action is a button (`btn preset-tonal`, above a list an [ActionButton](../../src/components/ActionButton.svelte)), one choice of several is a
  `SearchModeSwitch` (`isWide` in a grid with labels), and only a filter that is on or off is a `FilterChip`. In one group, all have icons or none. Exception: one choice of several that does not fit one row at 375 px uses chips, as the tabs of
  [ListedWords](../../src/components/ListedWords.svelte).
- A page uses the classes `page` and `page-title` from [app.css](../../src/app.css). Numbers with a noun come from `count` in [count.ts](../../src/lib/count.ts).
- Weight follows use: the action a screen is mainly for is the only filled button (`preset-filled-primary-500`). What is used once or twice
  goes into a "More actions" menu, not next to it in the same style. [Grammar](../../src/views/Grammar.svelte) has both.
- Under the mouse, a control gets a tint (`hover:tint-12`, which `btn` and `chip` have already) and never a changing `filter`
  such as `hover:brightness-125`: in desktop browsers, all text of the page jitters meanwhile.
- Nothing scrolls sideways. Let chips wrap, and open a [ChoiceSheet](../../src/components/ChoiceSheet.svelte) for choices
  that need more than two rows.
- Height is scarce on a phone. Do not give a single action a row of its own: put it in an existing
  row, such as the last line of a card ([WordActions](../../src/components/WordActions.svelte)). Do not add
  a button for what a control on the same screen already does, or a line that only counts what is visible.
- Icons at the right edge of a card share one vertical line: they are centered in a box of `size-11`
  that touches the edge. Check it with the `icons` action of `bun run ui`, because screenshots
  are not opened.
- Secondary actions inside cards and lists, such as edit, remove or "More actions", are plain
  icons (`btn-icon size-11` with a faded icon): no box, circle or red behind them. Filled red
  is only for the button that finally deletes.
- Corners are `rounded-lg` like the cards. The theme's own radii are far rounder; change them in
  [app.css](../../src/app.css), not in each component.
- Import each icon by itself, as in `import Check from '@lucide/svelte/icons/check'`. Importing from
  `@lucide/svelte` makes the development server send all icons, about 10 MB.
- Next to text, align an icon by its visual weight, not only by its box.

## Size

Keep one responsibility per component. Above roughly 150 lines, move logic that
does not need the DOM into `src/lib`, where it can be tested.
