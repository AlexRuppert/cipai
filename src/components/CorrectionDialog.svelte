<!--
  Corrects an AI entry for all users. Open for as long as it exists. There is one for the whole
  app, because lists destroy the cards that are scrolled away, and the text with them.
-->
<script lang="ts">
  import { LocalDictionaryApi } from '@/lib/api/dictionary'
  import {
    cleanCorrection,
    contentOf,
    findChanges,
    findProblem,
    isSameContent,
    mergeContents,
    toEditablePinyin,
    type EntryContent,
    type Field,
  } from '@/lib/dictionary/entry-content'
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
  import { rememberCorrection } from '@/stores/corrections'
  import { Dialog, Portal } from '@skeletonlabs/skeleton-svelte'
  import { tick } from 'svelte'

  interface Props {
    entry: PhraseDto.Output.GetNoSegments
    onClose: () => void
  }
  let { entry, onClose }: Props = $props()

  const id = $props.id()
  // svelte-ignore state_referenced_locally -- one form per entry
  const opened = contentOf(entry)
  /** The entry as last seen on the server. */
  let base = $state.raw<EntryContent>(opened)
  let form = $state(toForm(opened))
  let conflicts = $state.raw<Field[]>([])
  let problem = $state<string | null>(null)
  let isSaving = $state<boolean>(false)
  let firstField = $state<HTMLTextAreaElement>()

  const content = $derived(fromForm(form))
  const isChanged = $derived(!isSameContent(base, content))
  const hasExample = $derived(!!content.example)

  function toForm({ definitions, measureWord, example }: EntryContent) {
    return {
      definitions: definitions.join('\n'),
      measureWord: measureWord ?? '',
      sentence: example?.charText ?? '',
      pinyin: toEditablePinyin(example?.pinyinText ?? ''),
      translation: example?.translation ?? '',
    }
  }

  function fromForm(values: ReturnType<typeof toForm>) {
    return cleanCorrection({
      definitions: values.definitions.split('\n'),
      measureWord: values.measureWord,
      example: {
        charText: values.sentence,
        pinyinText: values.pinyin,
        translation: values.translation,
      },
    }) as EntryContent
  }

  function describe({ definitions, measureWord, example }: EntryContent) {
    return {
      definitions: `Meanings: ${definitions.join(' / ')}`,
      measureWord: `Measure word: ${measureWord ?? 'none'}`,
      example: example
        ? `Example: ${example.charText} ${toEditablePinyin(example.pinyinText)} – ${example.translation}`
        : 'Example: none',
    }
  }

  function removeExample() {
    form = { ...form, sentence: '', pinyin: '', translation: '' }
  }

  async function takeTheirs() {
    const kept = Object.fromEntries(
      conflicts.map((field) => [field, base[field]]),
    )
    form = toForm({ ...content, ...kept })
    conflicts = []
    await tick() // the closing dialog must not read values that just changed
    if (!isChanged) onClose() // nothing of mine is left to save
  }

  async function save(event: SubmitEvent) {
    event.preventDefault()
    if (isSaving) return
    if (!isChanged) return onClose()
    const mine = content
    const changes = findChanges(base, mine)
    problem = findProblem(changes)
    if (problem) return

    isSaving = true
    const result = await LocalDictionaryApi.correctPhrase(
      entry.key,
      base,
      changes,
    )
    isSaving = false
    if (result.status === 'failed') return
    const theirs = contentOf(result.phrase)
    rememberCorrection(entry.key, base, theirs)
    if (result.status === 'saved') return onClose()
    const merge = mergeContents(base, mine, theirs)
    base = theirs
    conflicts = merge.conflicts
    form = toForm(merge.merged)
  }
</script>

{#snippet field(
  key: keyof typeof form,
  label: string,
  rows: number,
  lang?: string,
)}
  <label class="grid gap-1 text-sm">
    <span class="opacity-70">{label}</span>
    <textarea
      bind:value={form[key]}
      class="textarea resize-none text-base"
      {rows}
      {lang}
      autocapitalize="off"
      autocomplete="off"
      spellcheck={!lang}></textarea>
  </label>
{/snippet}

<!-- a tap beside it must not throw away what was typed -->
<Dialog
  open
  closeOnInteractOutside={!isChanged}
  initialFocusEl={() => firstField ?? null}
  onOpenChange={({ open }) => {
    if (!open) onClose()
  }}
>
  <Portal>
    <Dialog.Backdrop class="fixed inset-0 z-50 bg-surface-50-950/70" />
    <!-- at the top, where the keyboard covers neither the first field nor "Save" -->
    <Dialog.Positioner
      class="fixed inset-0 z-50 flex items-start justify-center p-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:items-center"
    >
      <Dialog.Content
        class="animate-rise-in card flex max-h-full w-full max-w-md flex-col bg-surface-100-900 shadow-xl"
      >
        <form class="contents" onsubmit={save}>
          <div
            class="flex shrink-0 items-center gap-2 border-b border-surface-500/20 p-2"
          >
            <Dialog.CloseTrigger type="button" class="btn preset-tonal h-11">
              Cancel
            </Dialog.CloseTrigger>
            <Dialog.Title class="min-w-0 flex-1 truncate text-center">
              {entry.charText}
              <span class="text-sm opacity-70">
                {convertPinyinToToneMarks(entry.pinyinText)}
              </span>
            </Dialog.Title>
            <button
              type="submit"
              class="btn preset-filled-primary-500 h-11"
              disabled={isSaving || !isChanged}
            >
              Save
            </button>
          </div>
          <div class="flex min-h-0 flex-col gap-3 overflow-y-auto p-3">
            <Dialog.Description class="text-sm opacity-70">
              The dictionary is shared: everyone will see your correction.
            </Dialog.Description>
            <div class="contents" role="alert">
              {#if problem}
                <p class="animate-rise-in text-sm text-error-400">{problem}</p>
              {/if}
              {#if conflicts.length}
                <div
                  class="animate-rise-in grid gap-2 rounded-lg bg-amber-500/15 p-3 text-sm"
                >
                  <p>
                    Somebody else changed this too. The shared entry now says:
                  </p>
                  {#each conflicts as name (name)}
                    <p class="wrap-anywhere">{describe(base)[name]}</p>
                  {/each}
                  <button
                    type="button"
                    class="btn preset-tonal h-auto min-h-11 whitespace-normal"
                    onclick={takeTheirs}
                  >
                    Use this instead of mine
                  </button>
                  <p class="opacity-70">“Save” replaces it with yours.</p>
                </div>
              {/if}
            </div>
            <label class="grid gap-1 text-sm">
              <span class="opacity-70">Meanings, one per line</span>
              <textarea
                bind:this={firstField}
                bind:value={form.definitions}
                class="textarea resize-none text-base"
                rows={Math.min(8, form.definitions.split('\n').length + 1)}
                autocapitalize="off"
                autocomplete="off"></textarea>
            </label>
            <label class="grid gap-1 text-sm">
              <span class="opacity-70">Measure word, if it has one</span>
              <input
                bind:value={form.measureWord}
                class="input h-11 text-base"
                lang="zh"
                autocapitalize="off"
                autocomplete="off"
                spellcheck="false"
              />
            </label>
            {@render field('sentence', 'Example sentence', 2, 'zh')}
            <div class="grid gap-1" role="group" aria-labelledby={`${id}-hint`}>
              {@render field('pinyin', 'Its pinyin', 2, 'zh-Latn')}
              <p id={`${id}-hint`} class="text-xs opacity-60">
                Tones as marks or numbers: nǐ hǎo or ni3 hao3
              </p>
            </div>
            {@render field('translation', 'Its translation', 2)}
            {#if hasExample}
              <button
                type="button"
                class="btn preset-tonal h-11 self-start"
                onclick={removeExample}
              >
                Remove example
              </button>
            {/if}
          </div>
        </form>
      </Dialog.Content>
    </Dialog.Positioner>
  </Portal>
</Dialog>
