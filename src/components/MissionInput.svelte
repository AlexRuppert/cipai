<!-- The answer of the user in a mission. The microphone writes into the same field, so that it can be corrected. -->
<script lang="ts">
  import { MAX_ANSWER_LENGTH, type Mission } from '@/lib/missions/mission'
  import { listen } from '@/lib/speech/listen'
  import {
    describeRecognitionError,
    isUnavailable,
    type RecognitionError,
  } from '@/lib/speech/recognition-errors'
  import type { Recording } from '@/lib/speech/recorder'
  import { stopReading } from '@/lib/speech/tts'
  import { missionDraft, saveMission } from '@/stores/missions'
  import Mic from '@lucide/svelte/icons/mic'
  import SendHorizontal from '@lucide/svelte/icons/send-horizontal'
  import Square from '@lucide/svelte/icons/square'
  import { toaster } from './Toaster.svelte'

  interface Props {
    mission: Mission
    isDisabled: boolean
    onSend: (said: string, isSpoken: boolean) => void
  }
  let { mission, isDisabled, onSend }: Props = $props()

  const MAX_MS = 20_000

  let recording = $state.raw<Recording | null>(null)
  let isListening = $state<boolean>(false)

  const draft = $derived(
    missionDraft.value.id === mission.id
      ? missionDraft.value
      : { id: mission.id, text: '', isSpoken: false },
  )
  const update = (text: string, isSpoken = draft.isSpoken) =>
    (missionDraft.value = {
      id: mission.id,
      text,
      isSpoken: !!text && isSpoken,
    })

  function cancel() {
    recording?.cancel()
    recording = null
    isListening = false
  }

  function onError(error: RecognitionError) {
    cancel()
    const isInstalled = matchMedia('(display-mode: standalone)').matches
    const isLost = isUnavailable(error)
    const reason = describeRecognitionError(error, isInstalled)
    if (reason)
      toaster.error({
        title: isLost ? 'Type your answers instead' : 'Not understood',
        description: reason,
      })
    if (isLost) saveMission({ ...mission, hasMicrophone: false })
  }

  function toggle() {
    if (recording) return recording.stop()
    // the microphone stays off while something is read
    stopReading()
    let isOver = false
    const started = listen('mission', MAX_MS, {
      onStart: () => (isListening = true),
      onEnd: (heard) => {
        isOver = true
        cancel()
        // speaking again adds to what is there
        if (heard)
          update(
            `${draft.text}${heard.transcript.trim()}`.slice(
              0,
              MAX_ANSWER_LENGTH,
            ),
            true,
          )
      },
      onError: (error) => {
        isOver = true
        onError(error)
      },
    })
    // a refusal can come before `listen` returns
    if (!isOver) recording = started
  }

  function send(event: SubmitEvent) {
    event.preventDefault()
    if (isDisabled || !draft.text.trim()) return
    const { text, isSpoken } = draft
    cancel()
    onSend(text, isSpoken)
  }

  $effect(() => cancel)
</script>

<form class="flex items-center gap-2" onsubmit={send}>
  {#if mission.hasMicrophone}
    <button
      type="button"
      class={[
        'btn-icon size-12 shrink-0 rounded-full transition-colors duration-150 motion-reduce:transition-none',
        recording ? 'bg-error-600 text-white' : 'preset-tonal',
        isListening && 'animate-pulse motion-reduce:animate-none',
      ]}
      aria-label={recording ? 'Stop listening' : 'Speak'}
      aria-pressed={!!recording}
      disabled={isDisabled}
      onclick={toggle}
    >
      {#if recording}
        <Square class="size-5 fill-current" />
      {:else}
        <Mic class="size-6" />
      {/if}
    </button>
  {/if}
  <input
    type="text"
    class="input h-12 min-w-0 flex-1 text-base"
    aria-label="Your answer"
    placeholder="In Chinese, missing words in English"
    lang="zh"
    maxlength={MAX_ANSWER_LENGTH}
    autocomplete="off"
    enterkeyhint="send"
    bind:value={() => draft.text, (text) => update(text)}
  />
  <!-- keeps the keyboard of a phone open -->
  <button
    type="submit"
    class="btn-icon size-12 shrink-0 rounded-full preset-filled-primary-500"
    aria-label="Send"
    disabled={isDisabled || !draft.text.trim()}
    onpointerdown={(event) => event.preventDefault()}
  >
    <SendHorizontal class="size-5" />
  </button>
</form>
