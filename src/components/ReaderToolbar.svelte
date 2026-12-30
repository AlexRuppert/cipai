<!-- The row above an open text. -->
<script lang="ts" module>
  export type ReaderTab = 'text' | 'new'
</script>

<script lang="ts">
  import ActionMenu from '@/components/ActionMenu.svelte'
  import PinyinButton from '@/components/PinyinButton.svelte'
  import SearchModeSwitch from '@/components/SearchModeSwitch.svelte'
  import { hotkey } from '@/lib/shortcuts'
  import { savedText, updateSavedText } from '@/stores/reader'
  import ArrowLeft from '@lucide/svelte/icons/arrow-left'
  import Headphones from '@lucide/svelte/icons/headphones'
  import Shapes from '@lucide/svelte/icons/shapes'
  import Sparkles from '@lucide/svelte/icons/sparkles'
  import Highlighter from '@lucide/svelte/icons/highlighter'
  import Palette from '@lucide/svelte/icons/palette'
  import Pencil from '@lucide/svelte/icons/pencil'
  import Volume2 from '@lucide/svelte/icons/volume-2'

  interface Props {
    tab: ReaderTab
    /** How many words and grammar points the user does not know well. */
    toLearn: number
    isPlayerOpen: boolean
    /** Whether its row with the buttons is on the screen. */
    isPlayerShown: boolean
    /** Asks AI for all help once more; missing if there is none yet. */
    onPrepareAgain?: () => void
    onPlayer: () => void
    onTab: (tab: ReaderTab) => void
    onBack: () => void
    onEdit: () => void
  }
  let {
    tab,
    toLearn,
    isPlayerOpen,
    isPlayerShown,
    onTab,
    onBack,
    onEdit,
    onPlayer,
    onPrepareAgain,
  }: Props = $props()

  const textActions = $derived.by(() => {
    const { sound, tones, levels, grammarLearning, grammarNew } =
      savedText.value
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
      {
        label: 'Mark grammar in learning',
        icon: Shapes,
        isOn: grammarLearning,
        onSelect: () => updateSavedText({ grammarLearning: !grammarLearning }),
      },
      {
        label: 'Mark new grammar',
        icon: Shapes,
        isOn: grammarNew,
        onSelect: () => updateSavedText({ grammarNew: !grammarNew }),
      },
    ]
    return [
      ...(tab === 'text' ? display : []),
      {
        label: 'Change this text',
        icon: Pencil,
        onSelect: onEdit,
      },
      ...(onPrepareAgain
        ? [
            {
              label: 'Prepare again with AI',
              icon: Sparkles,
              onSelect: onPrepareAgain,
            },
          ]
        : []),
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
        { value: 'new', label: `${toLearn} to learn` },
      ]}
      onChange={onTab}
    />
  </div>
  {#if tab === 'text'}
    <button
      type="button"
      class={[
        'btn-icon size-11 shrink-0 transition-colors duration-150 motion-reduce:transition-none',
        isPlayerOpen && 'text-primary-400',
      ]}
      aria-label="Hear the text"
      title="Hear the text"
      {...isPlayerShown ? {} : hotkey('Space', 'Hear the text')}
      aria-pressed={isPlayerOpen}
      onclick={onPlayer}
    >
      <Headphones class="size-5" />
    </button>
    <PinyinButton
      class="w-15 shrink-0"
      mode={savedText.value.pinyin}
      onChange={(pinyin) => updateSavedText({ pinyin })}
    />
  {/if}
  <ActionMenu label="Display and changes" actions={textActions} />
</div>
