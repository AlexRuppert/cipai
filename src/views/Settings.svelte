<script lang="ts">
  import Card from '@/components/Card.svelte'
  import CharacterDisplay from '@/components/CharacterDisplay.svelte'
  import SaveFileButton from '@/components/SaveFileButton.svelte'
  import SkillChips from '@/components/SkillChips.svelte'
  import {
    characterDisplayOptions,
    llmApiKey,
    persistAppSettings,
  } from '@/stores/app'
  import {
    RETENTION,
    RetentionLevels,
    type RetentionLevel,
  } from '@/lib/settings/user-settings'
  import { count } from '@/lib/statistics/texts'
  import { goRoute } from '@/routes'
  import { loadAnkiFile, loadBackup } from '@/lib/transfer/files'
  import {
    loadUserSettings,
    updateUserSettings,
    userSettings,
  } from '@/stores/user-settings'
  import {
    Database,
    AudioLines,
    Eye,
    EyeOff,
    KeyRound,
    Languages,
    LibraryBig,
    ListPlus,
    Palette,
    Save,
    ShieldCheck,
    Sparkles,
    Sprout,
    Trash2,
  } from '@lucide/svelte'

  let apiKeyInput = $state(llmApiKey.value)
  let revealApiKey = $state(false)
  let storagePersisted = $state<boolean | null>(null)

  async function updateDisplayOption(
    key: 'showPinyin' | 'showToneMarks' | 'colorizeCharacters',
    value: boolean,
  ) {
    characterDisplayOptions.value = {
      ...characterDisplayOptions.value,
      [key]: value,
    }
    await persistAppSettings()
  }

  const RETENTION_LABELS: Record<RetentionLevel, string> = {
    relaxed: 'Relaxed',
    normal: 'Normal',
    thorough: 'Thorough',
  }

  const SESSION_MINUTES = [3, 5, 10, 15, 30]

  loadUserSettings()

  async function saveApiKey() {
    llmApiKey.value = apiKeyInput.trim()
    await persistAppSettings()
  }

  async function clearApiKey() {
    apiKeyInput = ''
    llmApiKey.value = ''
    await persistAppSettings()
  }

  async function refreshStoragePersistenceState() {
    storagePersisted = await navigator.storage.persisted()
  }

  $effect.pre(() => {
    refreshStoragePersistenceState()
  })
</script>

<section class="mx-auto w-full max-w-4xl p-4 sm:p-6 lg:p-8">
  <Card border class="p-5">
    <div class="relative flex items-start justify-between gap-3">
      <div>
        <p
          class="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.2em] text-primary-500"
        >
          <Sparkles class="size-4" />
          Preferences
        </p>
        <h2 class="mt-2 text-2xl font-semibold tracking-tight">Settings</h2>
        <p class="mt-1 text-sm text-surface-600-400">
          Personalize character rendering and secure your AI dictionary access.
        </p>
      </div>
    </div>

    <div class="mt-6 grid gap-4 lg:grid-cols-2">
      <article class="card preset-filled-surface-100-900 rounded-xl p-4">
        <header class="mb-3 flex items-center gap-2">
          <Palette class="size-5 text-primary-500" />
          <h3 class="font-medium">Character Display</h3>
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
        </div>

        <div
          class="mt-4 rounded-lg border border-dashed border-surface-400-600 p-3"
        >
          <p class="mb-2 text-xs uppercase tracking-[0.15em] text-surface-500">
            Preview
          </p>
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

      <article class="card preset-filled-surface-100-900 rounded-xl p-4">
        <header class="mb-3 flex items-center gap-2">
          <AudioLines class="size-5 text-primary-500" />
          <h3 class="font-medium">Review</h3>
        </header>
        <label
          class="mb-3 grid grid-cols-[1fr_auto] items-center gap-2 rounded-lg border border-surface-300-700 p-3"
        >
          <span class="text-sm">How well to remember</span>
          <select
            class="select w-auto text-base"
            value={userSettings.value.retention}
            onchange={(event) =>
              updateUserSettings({
                retention: event.currentTarget.value as RetentionLevel,
              })}
          >
            {#each RetentionLevels as level (level)}
              <option value={level}>
                {RETENTION_LABELS[level]} ({Math.round(
                  RETENTION[level] * 100,
                )}%)
              </option>
            {/each}
          </select>
          <span class="col-span-2 text-xs opacity-70">
            Higher means shorter gaps and more reviews. Applies to each word
            from its next review.
          </span>
        </label>
        <label
          class="mb-3 flex items-center justify-between gap-2 rounded-lg border border-surface-300-700 p-3"
        >
          <span class="text-sm">Session length</span>
          <select
            class="select w-auto text-base"
            value={userSettings.value.sessionMinutes}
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
        <div class="mt-3 rounded-lg border border-surface-300-700 p-3">
          <p class="text-sm">Skills for new words (at least one)</p>
          <SkillChips
            skills={userSettings.value.newWordSkills}
            label="Skills for new words"
            onChange={(newWordSkills) => updateUserSettings({ newWordSkills })}
          />
          <p class="text-xs opacity-70">
            For words you add from now on. To change words you already have, tap
            the bars on a library card, or “Filter” for many at once.
          </p>
        </div>
      </article>

      <article class="card preset-filled-surface-100-900 rounded-xl p-4">
        <header class="mb-3 flex items-center gap-2">
          <Sprout class="size-5 text-primary-500" />
          <h3 class="font-medium">Motivation</h3>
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
            After a session and in the statistics: words you know better now,
            milestones and your week. There are never reminders.
          </span>
        </label>
        {#if userSettings.value.encouragement}
          <label
            class="animate-rise-in mt-3 grid grid-cols-[1fr_auto] items-center gap-2 rounded-lg border border-surface-300-700 p-3"
          >
            <span class="text-sm">My weekly rhythm</span>
            <select
              class="select w-auto text-base"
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
              Any days you like. Every Monday starts fresh, and earlier weeks
              are not compared.
            </span>
          </label>
        {/if}
      </article>

      <article class="card preset-filled-surface-100-900 rounded-xl p-4">
        <header class="mb-3 flex items-center gap-2">
          <LibraryBig class="size-5 text-primary-500" />
          <h3 class="font-medium">Your words</h3>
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
            <p class="mt-1 opacity-70">
              From a teacher, a textbook or Anki. You see what was found before
              anything is added.
            </p>
          </div>
          <div>
            <SaveFileButton
              class="w-full"
              label="Export for Anki"
              load={() => loadAnkiFile()}
            />
            <p class="mt-1 opacity-70">
              All words with pinyin, meaning, example, note and tags. For only
              some of them, use “Filter” in the library.
            </p>
          </div>
          <div>
            <SaveFileButton
              class="w-full"
              label="Save a backup"
              load={loadBackup}
            />
            <p class="mt-1 opacity-70">
              Your words, schedules, all answers, tags and settings, to keep for
              yourself. The app cannot load it again yet.
            </p>
          </div>
        </div>
      </article>

      <article class="card preset-filled-surface-100-900 rounded-xl p-4">
        <header class="mb-3 flex items-center gap-2">
          <KeyRound class="size-5 text-primary-500" />
          <h3 class="font-medium">AI API Key</h3>
        </header>

        <p class="mb-3 text-sm text-surface-600-400">
          Used for AI dictionary lookup calls in browser sessions.
        </p>

        <div class="flex gap-2">
          <input
            class="input"
            type={revealApiKey ? 'text' : 'password'}
            placeholder="Paste DeepSeek-compatible API key"
            value={apiKeyInput}
            oninput={(event) =>
              (apiKeyInput = (event.currentTarget as HTMLInputElement).value)}
            onblur={saveApiKey}
          />
          <button
            class="btn-icon hover:preset-tonal"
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

        <div class="mt-3 flex flex-wrap gap-2">
          <button
            class="btn preset-filled-primary-100-900"
            type="button"
            onclick={saveApiKey}
          >
            <Save class="mr-1 size-4" /> Save key
          </button>
          <button class="btn preset-tonal" type="button" onclick={clearApiKey}>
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
    <p class="mt-4 text-xs opacity-60">
      Stroke order: Hanzi Writer and Make Me a Hanzi, © 1999 Arphic Technology,
      <a
        class="underline"
        href="/stroke-data-license.txt"
        target="_blank"
        rel="noopener"
      >
        license
      </a>.
    </p>
  </Card>
</section>
