<!-- The controls for hearing a text, in one row below it. The button above the text closes them. -->
<script lang="ts">
  import { AFTER_SENTENCE, type AfterSentence } from '@/lib/reader/saved-text'
  import type { TextPlayer } from '@/lib/speech/text-player.svelte'
  import { hotkey } from '@/lib/shortcuts'
  import { awaitedText } from '@/lib/speech/tts'
  import { keepToastsAbove } from '@/lib/toast-room'
  import { savedText, updateSavedText } from '@/stores/reader'
  import type { LucideIcon } from '@lucide/svelte'
  import ArrowRight from '@lucide/svelte/icons/arrow-right'
  import Ear from '@lucide/svelte/icons/ear'
  import Check from '@lucide/svelte/icons/check'
  import Hourglass from '@lucide/svelte/icons/hourglass'
  import OctagonPause from '@lucide/svelte/icons/octagon-pause'
  import Pause from '@lucide/svelte/icons/pause'
  import Play from '@lucide/svelte/icons/play'
  import Repeat1 from '@lucide/svelte/icons/repeat-1'
  import RotateCcw from '@lucide/svelte/icons/rotate-ccw'
  import SkipBack from '@lucide/svelte/icons/skip-back'
  import SkipForward from '@lucide/svelte/icons/skip-forward'
  import SquareSplitHorizontal from '@lucide/svelte/icons/square-split-horizontal'
  import Turtle from '@lucide/svelte/icons/turtle'
  import { Menu } from '@skeletonlabs/skeleton-svelte'
  import DisplayButton from './DisplayButton.svelte'
  import LazyPopup from './LazyPopup.svelte'

  interface Props {
    player: TextPlayer
  }
  let { player }: Props = $props()

  const CHOICES: Record<
    AfterSentence,
    { caption: string; label: string; icon: LucideIcon }
  > = {
    go: { caption: 'Go on', label: 'Go on with the next', icon: ArrowRight },
    wait: { caption: 'Wait', label: 'Wait while I repeat it', icon: Hourglass },
    stop: { caption: 'Stop', label: 'Stop until I tap', icon: OctagonPause },
    repeat: { caption: 'Repeat', label: 'Read it again', icon: Repeat1 },
  }
  const { afterSentence, listenFirst } = $derived(savedText.value)
  const LISTEN_FIRST = 'listen-first'
  const choice = $derived(CHOICES[afterSentence])

  function choose(value: string) {
    if (value === LISTEN_FIRST)
      return updateSavedText({ listenFirst: !listenFirst })
    const next = AFTER_SENTENCE.find((known) => known === value)
    if (next) updateSavedText({ afterSentence: next })
  }
</script>

{#snippet button(
  label: string,
  Icon: LucideIcon,
  key: string,
  onclick: () => void,
)}
  <button
    type="button"
    class="btn-icon h-12 min-w-0 flex-1"
    aria-label={label}
    {...hotkey(key, label)}
    {onclick}
  >
    <Icon class="size-5" />
  </button>
{/snippet}

{#snippet mainButton(label: string, Icon: LucideIcon, onclick: () => void)}
  <button
    type="button"
    class={[
      'btn-icon preset-filled-primary-500 size-12 shrink-0 rounded-full',
      awaitedText.value !== null && 'animate-awaited',
    ]}
    aria-label={label}
    {...hotkey('Space', label)}
    {onclick}
  >
    <Icon class="size-6" />
  </button>
{/snippet}

<div
  class="animate-rise-in flex shrink-0 items-center border-t border-surface-300-700 pt-1 pb-[calc(--spacing(1)+env(safe-area-inset-bottom))]"
  role="group"
  aria-label="Hear the text"
  {@attach keepToastsAbove}
>
  <LazyPopup
    kind="menu"
    placement="top"
    onSelect={choose}
    class="flex h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-xs whitespace-nowrap text-primary-400"
    aria-label={`After a sentence: ${choice.label}`}
    {...hotkey('F', 'After a sentence')}
  >
    {#snippet trigger()}
      <choice.icon class="size-5" />
      {choice.caption}
    {/snippet}
    <Menu.Content class="animate-rise-in">
      <Menu.ItemGroup>
        <Menu.ItemGroupLabel>After a sentence</Menu.ItemGroupLabel>
        {#each AFTER_SENTENCE as value (value)}
          {const { label, icon: Icon } = CHOICES[value]}
          <Menu.Item
            {value}
            class="h-11"
            role="menuitemradio"
            aria-checked={value === afterSentence}
          >
            <Icon class="size-4" />
            <Menu.ItemText>{label}</Menu.ItemText>
            <Check
              class={['ml-auto size-4', value !== afterSentence && 'invisible']}
            />
          </Menu.Item>
        {/each}
      </Menu.ItemGroup>
      <Menu.Separator class="my-2" />
      <Menu.Item
        value={LISTEN_FIRST}
        class="h-11"
        role="menuitemcheckbox"
        aria-checked={listenFirst}
      >
        <Ear class="size-4" />
        <Menu.ItemText>Hide the text until I tap it</Menu.ItemText>
        <Check class={['ml-auto size-4', !listenFirst && 'invisible']} />
      </Menu.Item>
    </Menu.Content>
  </LazyPopup>
  {#if afterSentence === 'stop'}
    {@render button('Hear it again', RotateCcw, 'R', () => player.again())}
  {:else}
    {@render button('Previous sentence', SkipBack, 'Q', () => player.skip(-1))}
  {/if}
  {#if player.isPlaying}
    {@render mainButton('Pause', Pause, () => player.pause())}
  {:else}
    {@render mainButton('Play', Play, () => player.play())}
  {/if}
  {@render button('Next sentence', SkipForward, 'W', () => player.skip(1))}
  <DisplayButton
    class="flex-1"
    isOn={savedText.value.slow}
    isPressed={savedText.value.slow}
    caption="Slow"
    label="Read slowly"
    key="S"
    onclick={() => {
      updateSavedText({ slow: !savedText.value.slow })
      player.restart()
    }}
  >
    <Turtle class="size-5" />
  </DisplayButton>
  <DisplayButton
    class="flex-1"
    isOn={savedText.value.parts}
    isPressed={savedText.value.parts}
    caption="Parts"
    label="Each part before the whole sentence"
    key="D"
    onclick={() => {
      updateSavedText({ parts: !savedText.value.parts })
      player.restart()
    }}
  >
    <SquareSplitHorizontal class="size-5" />
  </DisplayButton>
</div>
