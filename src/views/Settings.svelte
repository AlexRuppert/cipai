<script lang="ts">
  import CharacterDisplay from '@/components/CharacterDisplay.svelte'
  import LoadBackup from '@/components/LoadBackup.svelte'
  import SaveFileButton from '@/components/SaveFileButton.svelte'
  import SectionNav from '@/components/SectionNav.svelte'
  import SecretInput from '@/components/SecretInput.svelte'
  import SettingRow from '@/components/SettingRow.svelte'
  import SettingsCard from '@/components/SettingsCard.svelte'
  import SkillChips from '@/components/SkillChips.svelte'
  import VoiceSettings from '@/components/VoiceSettings.svelte'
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
  import { parseQueryString } from '@/lib/query-params'
  import { count } from '@/lib/count'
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
  import { router } from 'svelte-spa-router'

  /** By the titles of the cards. */
  const SECTIONS = [
    { title: 'Review', detail: 'How often, how long, skills, tones' },
    { title: 'Motivation', detail: 'What I achieved, weekly rhythm' },
    { title: 'Characters', detail: 'Pinyin, tone marks, colors' },
    { title: 'Voice', detail: 'Compare, choose and download voices' },
    { title: 'Your words', detail: 'Import, export, backup' },
    { title: 'AI key', detail: 'Also storage on this device' },
  ]

  let apiKeyInput = $state(llmApiKey.value)
  /** From a hint that AI needs a key, or that there is a better voice. */
  const target = parseQueryString(router.querystring).get('at')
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

<section class="page">
  <h1 class="page-title pb-2">Settings</h1>
  <SectionNav title="All settings" sections={SECTIONS} />
  <div class="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
    <SettingsCard title="Review" icon={AudioLines}>
      <SettingRow
        label="How well to remember"
        hint="Higher means more reviews. Counts from the next review of each word."
      >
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
      </SettingRow>
      <SettingRow label="Session length">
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
      </SettingRow>
      <SettingRow
        label="Listen: show pinyin instead of audio"
        isOn={userSettings.value.listenWithPinyin}
        onSwitch={(listenWithPinyin) =>
          updateUserSettings({ listenWithPinyin })}
      />
      <SettingRow
        label="Confirm ratings with a button"
        isOn={userSettings.value.confirmRatings}
        onSwitch={(confirmRatings) => updateUserSettings({ confirmRatings })}
      />
      <SettingRow
        label="Left-handed: ratings in the left corner"
        isOn={userSettings.value.leftHanded}
        onSwitch={(leftHanded) => updateUserSettings({ leftHanded })}
      />
      <div class="rounded-lg border border-surface-300-700 p-3">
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
      <ToneStrictness />
    </SettingsCard>

    <SettingsCard title="Motivation" icon={Sprout}>
      <SettingRow
        label="Show what I achieved"
        hint="After a session and in the statistics. There are never reminders."
        isOn={userSettings.value.encouragement}
        onSwitch={(encouragement) => updateUserSettings({ encouragement })}
      />
      {#if userSettings.value.encouragement}
        <div class="animate-rise-in">
          <SettingRow
            label="My weekly rhythm"
            hint="Any days you like. Every Monday starts fresh."
          >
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
          </SettingRow>
        </div>
      {/if}
    </SettingsCard>

    <SettingsCard title="Characters" icon={Palette}>
      <SettingRow
        label="Show pinyin"
        icon={Languages}
        isOn={characterDisplayOptions.value.showPinyin}
        onSwitch={(isOn) => updateDisplayOption('showPinyin', isOn)}
      />
      <SettingRow
        label="Show tone marks"
        icon={ShieldCheck}
        isOn={characterDisplayOptions.value.showToneMarks}
        onSwitch={(isOn) => updateDisplayOption('showToneMarks', isOn)}
      />
      <SettingRow
        label="Colorize characters"
        icon={Palette}
        isOn={characterDisplayOptions.value.colorizeCharacters}
        onSwitch={(isOn) => updateDisplayOption('colorizeCharacters', isOn)}
      />
      <SettingRow
        label="Read aloud when tapped"
        icon={Volume2}
        hint="Reads the whole word or sentence and opens the character's details."
        isOn={userSettings.value.readOnTap}
        onSwitch={(readOnTap) => updateUserSettings({ readOnTap })}
      />
      <div class="rounded-lg border border-dashed border-surface-400-600 p-3">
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
    </SettingsCard>

    <div
      class="scroll-mt-15"
      {@attach (element) => {
        if (target === 'voice') element.scrollIntoView({ block: 'start' })
      }}
    >
      <VoiceSettings />
    </div>

    <SettingsCard title="Your words" icon={LibraryBig}>
      <div class="text-xs">
        <button
          type="button"
          class="btn preset-tonal h-11 w-full text-sm"
          onclick={() => goRoute('/import')}
        >
          <ListPlus class="size-4" /> Import a list of words
        </button>
        <p class="mt-1 opacity-70">From a teacher, a textbook or Anki.</p>
      </div>
      <div class="text-xs">
        <SaveFileButton
          class="w-full"
          label="Export for Anki"
          load={() => loadAnkiFile()}
        />
        <p class="mt-1 opacity-70">
          All words. For some of them, use “Filter” in the library.
        </p>
      </div>
      <div class="text-xs">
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
    </SettingsCard>

    <div
      {@attach (element) => {
        if (target === 'ai-key') element.scrollIntoView({ block: 'center' })
      }}
    >
      <SettingsCard title="AI key" icon={KeyRound}>
        <p class="text-sm opacity-80">For everything that asks AI.</p>
        <SecretInput
          bind:value={apiKeyInput}
          name="AI key"
          label="AI key"
          placeholder="Paste DeepSeek-compatible API key"
          onblur={leaveApiKey}
        />
        <p class="text-xs opacity-70">
          Stays on this device, also when you sign out or someone else signs in.
          “Clear key” removes it.
        </p>
        <div class="flex flex-wrap gap-2">
          <button
            class="btn preset-filled-primary-500 h-11"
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
        <div
          class="flex items-center justify-between gap-2 rounded-lg border border-surface-300-700 p-3"
        >
          <p class="inline-flex items-center gap-2 text-sm">
            <Database class="size-4" /> Persistent browser storage
          </p>
          {#if storagePersisted !== null}
            <span
              class={[
                'badge whitespace-nowrap',
                storagePersisted
                  ? 'preset-filled-success-500'
                  : 'preset-filled-warning-500',
              ]}
            >
              {storagePersisted ? 'Enabled' : 'Not enabled'}
            </span>
          {/if}
        </div>
      </SettingsCard>
    </div>
  </div>
  <p class="mt-4 hidden text-center text-sm opacity-70 pointer-fine:block">
    Tap Alt on any screen to see its keys.
  </p>
  <!-- the license wants the source, itself and that something was changed -->
  <p class="mt-4 text-center text-xs opacity-70">
    The dictionary is based on
    <a
      class="anchor"
      href="https://cc-cedict.org"
      target="_blank"
      rel="noreferrer"
    >
      CC-CEDICT
    </a>, with changes, under the license
    <a
      class="anchor"
      href="https://creativecommons.org/licenses/by-sa/4.0/"
      target="_blank"
      rel="noreferrer"
    >
      CC BY-SA 4.0
    </a>.
  </p>
</section>
