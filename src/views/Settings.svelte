<script lang="ts">
  import CharacterDisplay from '@/components/CharacterDisplay.svelte'
  import LoadBackup from '@/components/LoadBackup.svelte'
  import SaveFileButton from '@/components/SaveFileButton.svelte'
  import SkillChips from '@/components/SkillChips.svelte'
  import ToneStrictness from '@/components/ToneStrictness.svelte'
  import { toaster } from '@/components/Toaster.svelte'
  import {
    characterDisplayOptions,
    llmApiKey,
    persistAppSettings,
  } from '@/stores/app'
  import {
    RETENTION,
    RetentionLevels,
    offeredMinutes,
    SESSION_MINUTES,
    type RetentionLevel,
  } from '@/lib/settings/user-settings'
  import { count } from '@/lib/statistics/texts'
  import { goRoute } from '@/routes'
  import { loadAnkiFile } from '@/lib/transfer/anki-file'
  import { createBackupFile } from '@/lib/transfer/files'
  import {
    loadUserSettings,
    updateUserSettings,
    userSettings,
  } from '@/stores/user-settings'
  import Database from '@lucide/svelte/icons/database'
  import AudioLines from '@lucide/svelte/icons/audio-lines'
  import Eye from '@lucide/svelte/icons/eye'
  import EyeOff from '@lucide/svelte/icons/eye-off'
  import KeyRound from '@lucide/svelte/icons/key-round'
  import Languages from '@lucide/svelte/icons/languages'
  import LibraryBig from '@lucide/svelte/icons/library-big'
  import ListPlus from '@lucide/svelte/icons/list-plus'
  import Palette from '@lucide/svelte/icons/palette'
  import Save from '@lucide/svelte/icons/save'
  import ShieldCheck from '@lucide/svelte/icons/shield-check'
  import Sprout from '@lucide/svelte/icons/sprout'
  import Trash2 from '@lucide/svelte/icons/trash-2'
  import Volume2 from '@lucide/svelte/icons/volume-2'

  let apiKeyInput = $state(llmApiKey.value)
  let revealApiKey = $state(false)
  let storagePersisted = $state<boolean | null>(null)

  function updateDisplayOption(
    key: 'showPinyin' | 'showToneMarks' | 'colorizeCharacters',
    value: boolean,
  ) {
    characterDisplayOptions.value = {
      ...characterDisplayOptions.value,
      [key]: value,
    }
    persistAppSettings()
  }

  const RETENTION_LABELS: Record<RetentionLevel, string> = {
    relaxed: 'Relaxed',
    normal: 'Normal',
    thorough: 'Thorough',
  }

  loadUserSettings()

  function saveApiKey() {
    const key = apiKeyInput.trim()
    llmApiKey.value = key
    // leaving the field saves too, so a tap on the button shows the same message again
    const id = 'ai-key'
    if (!persistAppSettings())
      toaster.error({
        id,
        title: 'Not saved',
        description: 'This device could not store the key.',
      })
    else
      toaster.success({
        id,
        title: key ? 'Key saved' : 'Key removed',
        description: key ? 'You can use AI now.' : 'AI is off.',
      })
  }

  function leaveApiKey() {
    if (apiKeyInput.trim() !== llmApiKey.value) saveApiKey()
  }

  function clearApiKey() {
    apiKeyInput = ''
    saveApiKey()
  }

  async function refreshStoragePersistenceState() {
    storagePersisted = await navigator.storage.persisted()
  }

  $effect.pre(() => {
    refreshStoragePersistenceState()
  })
</script>

<section class="mx-auto w-full max-w-4xl p-4">
  <h1 class="pb-4 text-2xl font-semibold">Settings</h1>
  <div class="grid gap-4 lg:grid-cols-2">
    <article class="card preset-filled-surface-100-900 rounded-lg p-4">
      <header class="mb-3 flex items-center gap-2">
        <AudioLines class="size-5 text-primary-500" />
        <h2 class="heading">Review</h2>
      </header>
      <label
        class="mb-3 grid grid-cols-[1fr_auto] items-center gap-2 rounded-lg border border-surface-300-700 p-3"
      >
        <span class="text-sm">How well to remember</span>
        <select
          class="select h-11 w-auto text-base"
          value={userSettings.value.retention}
          onchange={(event) =>
            updateUserSettings({
              retention: event.currentTarget.value as RetentionLevel,
            })}
        >
          {#each RetentionLevels as level (level)}
            <option value={level}>
              {RETENTION_LABELS[level]} ({Math.round(RETENTION[level] * 100)}%)
            </option>
          {/each}
        </select>
        <span class="col-span-2 text-xs opacity-70">
          Higher means more reviews. Counts from the next review of each word.
        </span>
      </label>
      <label
        class="mb-3 flex items-center justify-between gap-2 rounded-lg border border-surface-300-700 p-3"
      >
        <span class="text-sm">Session length</span>
        <select
          class="select h-11 w-auto text-base"
          value={offeredMinutes(userSettings.value.sessionMinutes)}
          onchange={(event) =>
            updateUserSettings({
              sessionMinutes: Number(event.currentTarget.value),
            })}
        >
          {#each SESSION_MINUTES as minutes (minutes)}
            <option value={minutes}>{minutes} minutes</option>
          {/each}
        </select>
      </label>
      <label
        class="flex items-center justify-between gap-2 rounded-lg border border-surface-300-700 p-3"
      >
        <span class="text-sm">Listen: show pinyin instead of audio</span>
        <input
          class="checkbox"
          type="checkbox"
          checked={userSettings.value.listenWithPinyin}
          onchange={(event) =>
            updateUserSettings({
              listenWithPinyin: event.currentTarget.checked,
            })}
        />
      </label>
      <label
        class="mt-3 flex items-center justify-between gap-2 rounded-lg border border-surface-300-700 p-3"
      >
        <span class="text-sm">Confirm ratings with a button</span>
        <input
          class="checkbox"
          type="checkbox"
          checked={userSettings.value.confirmRatings}
          onchange={(event) =>
            updateUserSettings({ confirmRatings: event.currentTarget.checked })}
        />
      </label>
      <label
        class="mt-3 flex items-center justify-between gap-2 rounded-lg border border-surface-300-700 p-3"
      >
        <span class="text-sm">Left-handed: ratings in the left corner</span>
        <input
          class="checkbox"
          type="checkbox"
          checked={userSettings.value.leftHanded}
          onchange={(event) =>
            updateUserSettings({ leftHanded: event.currentTarget.checked })}
        />
      </label>
      <div class="mt-3 rounded-lg border border-surface-300-700 p-3">
        <p class="text-sm">Skills for new words</p>
        <SkillChips
          skills={userSettings.value.newWordSkills}
          label="Skills for new words"
          onChange={(newWordSkills) => updateUserSettings({ newWordSkills })}
        />
        <p class="text-xs opacity-70">
          For words you already have, tap the bars on the card in the library.
        </p>
      </div>
      <div class="mt-3"><ToneStrictness /></div>
    </article>

    <article class="card preset-filled-surface-100-900 rounded-lg p-4">
      <header class="mb-3 flex items-center gap-2">
        <Sprout class="size-5 text-primary-500" />
        <h2 class="heading">Motivation</h2>
      </header>
      <label
        class="grid grid-cols-[1fr_auto] items-center gap-2 rounded-lg border border-surface-300-700 p-3"
      >
        <span class="text-sm">Show what I achieved</span>
        <input
          class="checkbox"
          type="checkbox"
          checked={userSettings.value.encouragement}
          onchange={(event) =>
            updateUserSettings({
              encouragement: event.currentTarget.checked,
            })}
        />
        <span class="col-span-2 text-xs opacity-70">
          After a session and in the statistics. There are never reminders.
        </span>
      </label>
      {#if userSettings.value.encouragement}
        <label
          class="animate-rise-in mt-3 grid grid-cols-[1fr_auto] items-center gap-2 rounded-lg border border-surface-300-700 p-3"
        >
          <span class="text-sm">My weekly rhythm</span>
          <select
            class="select h-11 w-auto text-base"
            value={userSettings.value.weeklyDays}
            onchange={(event) =>
              updateUserSettings({
                weeklyDays: Number(event.currentTarget.value),
              })}
          >
            <option value={0}>No plan</option>
            {#each [1, 2, 3, 4, 5, 6, 7] as days (days)}
              <option value={days}>{count(days, 'day')} a week</option>
            {/each}
          </select>
          <span class="col-span-2 text-xs opacity-70">
            Any days you like. Every Monday starts fresh.
          </span>
        </label>
      {/if}
    </article>

    <article class="card preset-filled-surface-100-900 rounded-lg p-4">
      <header class="mb-3 flex items-center gap-2">
        <Palette class="size-5 text-primary-500" />
        <h2 class="heading">Characters</h2>
      </header>

      <div class="space-y-3">
        <label
          class="flex items-center justify-between gap-2 rounded-lg border border-surface-300-700 p-3"
        >
          <span class="inline-flex items-center gap-2 text-sm">
            <Languages class="size-4" /> Show pinyin
          </span>
          <input
            class="checkbox"
            type="checkbox"
            checked={characterDisplayOptions.value.showPinyin}
            onchange={(event) =>
              updateDisplayOption(
                'showPinyin',
                (event.currentTarget as HTMLInputElement).checked,
              )}
          />
        </label>

        <label
          class="flex items-center justify-between gap-2 rounded-lg border border-surface-300-700 p-3"
        >
          <span class="inline-flex items-center gap-2 text-sm">
            <ShieldCheck class="size-4" /> Show tone marks
          </span>
          <input
            class="checkbox"
            type="checkbox"
            checked={characterDisplayOptions.value.showToneMarks}
            onchange={(event) =>
              updateDisplayOption(
                'showToneMarks',
                (event.currentTarget as HTMLInputElement).checked,
              )}
          />
        </label>

        <label
          class="flex items-center justify-between gap-2 rounded-lg border border-surface-300-700 p-3"
        >
          <span class="inline-flex items-center gap-2 text-sm">
            <Palette class="size-4" /> Colorize characters
          </span>
          <input
            class="checkbox"
            type="checkbox"
            checked={characterDisplayOptions.value.colorizeCharacters}
            onchange={(event) =>
              updateDisplayOption(
                'colorizeCharacters',
                (event.currentTarget as HTMLInputElement).checked,
              )}
          />
        </label>

        <label
          class="grid grid-cols-[1fr_auto] items-center gap-2 rounded-lg border border-surface-300-700 p-3"
        >
          <span class="inline-flex items-center gap-2 text-sm">
            <Volume2 class="size-4" /> Read aloud when tapped
          </span>
          <input
            class="checkbox"
            type="checkbox"
            checked={userSettings.value.readOnTap}
            onchange={(event) =>
              updateUserSettings({ readOnTap: event.currentTarget.checked })}
          />
          <span class="col-span-2 text-xs opacity-70">
            Reads the whole word or sentence and opens the character's details.
          </span>
        </label>
      </div>

      <div
        class="mt-4 rounded-lg border border-dashed border-surface-400-600 p-3"
      >
        <p class="heading mb-2 text-sm">Preview</p>
        <CharacterDisplay
          char="好"
          pinyin="hao3"
          viewOptions={{
            showPinyin: characterDisplayOptions.value.showPinyin,
            showToneMarks: characterDisplayOptions.value.showToneMarks,
            showColor: characterDisplayOptions.value.colorizeCharacters,
          }}
        />
      </div>
    </article>

    <article class="card preset-filled-surface-100-900 rounded-lg p-4">
      <header class="mb-3 flex items-center gap-2">
        <LibraryBig class="size-5 text-primary-500" />
        <h2 class="heading">Your words</h2>
      </header>
      <div class="flex flex-col gap-3 text-xs">
        <div>
          <button
            type="button"
            class="btn preset-tonal h-11 w-full text-sm"
            onclick={() => goRoute('/import')}
          >
            <ListPlus class="size-4" /> Import a list of words
          </button>
          <p class="mt-1 opacity-70">From a teacher, a textbook or Anki.</p>
        </div>
        <div>
          <SaveFileButton
            class="w-full"
            label="Export for Anki"
            load={() => loadAnkiFile()}
          />
          <p class="mt-1 opacity-70">
            All words. For some of them, use “Filter” in the library.
          </p>
        </div>
        <div>
          <SaveFileButton
            class="w-full"
            label="Save a backup"
            load={createBackupFile}
          />
          <p class="mt-1 opacity-70">
            Your words, progress, notes, tags and texts in one ZIP file, without
            settings.
          </p>
        </div>
        <LoadBackup />
      </div>
    </article>

    <article class="card preset-filled-surface-100-900 rounded-lg p-4">
      <header class="mb-3 flex items-center gap-2">
        <KeyRound class="size-5 text-primary-500" />
        <h2 class="heading">AI key</h2>
      </header>

      <p class="mb-3 text-sm text-surface-600-400">
        For everything that asks AI.
      </p>

      <div class="flex gap-2">
        <input
          class="input h-11 text-base"
          aria-label="AI key"
          type={revealApiKey ? 'text' : 'password'}
          placeholder="Paste DeepSeek-compatible API key"
          value={apiKeyInput}
          oninput={(event) =>
            (apiKeyInput = (event.currentTarget as HTMLInputElement).value)}
          onblur={leaveApiKey}
        />
        <button
          class="btn-icon size-11 shrink-0 hover:preset-tonal"
          type="button"
          title={revealApiKey ? 'Hide API key' : 'Reveal API key'}
          aria-label={revealApiKey ? 'Hide API key' : 'Reveal API key'}
          onclick={() => (revealApiKey = !revealApiKey)}
        >
          {#if revealApiKey}
            <EyeOff class="size-4" />
          {:else}
            <Eye class="size-4" />
          {/if}
        </button>
      </div>

      <p class="mt-1 text-xs opacity-60">
        Stays on this device, also when you sign out or someone else signs in.
        "Clear key" removes it.
      </p>

      <div class="mt-3 flex flex-wrap gap-2">
        <button
          class="btn preset-filled-primary-100-900 h-11"
          type="button"
          onclick={saveApiKey}
        >
          <Save class="mr-1 size-4" /> Save key
        </button>
        <button
          class="btn preset-tonal h-11"
          type="button"
          onclick={clearApiKey}
        >
          <Trash2 class="mr-1 size-4" /> Clear key
        </button>
      </div>

      <div class="mt-4 rounded-lg border border-surface-300-700 p-3">
        <div class="flex items-center justify-between gap-2">
          <p class="inline-flex items-center gap-2 text-sm">
            <Database class="size-4" /> Persistent browser storage
          </p>
          <span
            class={[
              'badge whitespace-nowrap',
              storagePersisted
                ? 'preset-filled-success'
                : 'preset-filled-warning',
            ]}
          >
            {#if storagePersisted}
              Enabled
            {:else}
              Not enabled
            {/if}
          </span>
        </div>
      </div>
    </article>
  </div>
</section>
