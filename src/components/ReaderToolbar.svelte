<!-- The row above an open text. -->
<script lang="ts" module>
  export type ReaderTab = 'text' | 'new'
</script>

<script lang="ts">
  import ActionMenu from '@/components/ActionMenu.svelte'
  import PinyinButton from '@/components/PinyinButton.svelte'
  import SearchModeSwitch from '@/components/SearchModeSwitch.svelte'
  import { savedText, updateSavedText } from '@/stores/reader'
  import ArrowLeft from '@lucide/svelte/icons/arrow-left'
  import BookmarkPlus from '@lucide/svelte/icons/bookmark-plus'
  import Highlighter from '@lucide/svelte/icons/highlighter'
  import Palette from '@lucide/svelte/icons/palette'
  import Pencil from '@lucide/svelte/icons/pencil'
  import Volume2 from '@lucide/svelte/icons/volume-2'

  interface Props {
    tab: ReaderTab
    /** How many words of the text are new. */
    newCount: number
    isSaving: boolean
    onTab: (tab: ReaderTab) => void
    onBack: () => void
    onSave: () => void
    onEdit: () => void
  }
  let { tab, newCount, isSaving, onTab, onBack, onSave, onEdit }: Props =
    $props()

  const textActions = $derived.by(() => {
    const { sound, tones, levels } = savedText.value
    const display = [
      {
        label: 'Read tapped words aloud',
        icon: Volume2,
        isOn: sound,
        onSelect: () => updateSavedText({ sound: !sound }),
      },
      {
        label: 'Color by tone',
        icon: Palette,
        isOn: tones,
        onSelect: () => updateSavedText({ tones: !tones }),
      },
      {
        label: 'Mark new and learning',
        icon: Highlighter,
        isOn: levels,
        onSelect: () => updateSavedText({ levels: !levels }),
      },
    ]
    return [
      ...(tab === 'text' ? display : []),
      {
        label: 'Change this text',
        icon: Pencil,
        onSelect: onEdit,
      },
    ]
  })
</script>

<!-- without padding at the sides, the outer icons are where the text starts and ends -->
<div class="mx-auto flex w-full max-w-3xl items-center gap-1 pt-1">
  <button
    type="button"
    class="btn-icon size-11 shrink-0"
    aria-label="My texts"
    title="My texts"
    onclick={onBack}
  >
    <ArrowLeft class="size-5" />
  </button>
  <div class="min-w-0 flex-1 sm:flex sm:justify-center">
    <SearchModeSwitch
      value={tab}
      options={[
        { value: 'text', label: 'Text' },
        { value: 'new', label: `${newCount} new` },
      ]}
      onChange={onTab}
    />
  </div>
  {#if savedText.value.id === null}
    <button
      type="button"
      class="btn-icon size-11 shrink-0"
      aria-label="Save this text"
      title="Save this text"
      disabled={isSaving}
      onclick={onSave}
    >
      <BookmarkPlus class="size-5" />
    </button>
  {/if}
  {#if tab === 'text'}
    <PinyinButton
      class="w-15 shrink-0"
      mode={savedText.value.pinyin}
      onChange={(pinyin) => updateSavedText({ pinyin })}
    />
  {/if}
  <ActionMenu label="Display and changes" actions={textActions} />
</div>
