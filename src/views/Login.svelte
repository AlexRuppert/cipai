<script lang="ts">
  import Card from '@/components/Card.svelte'
  import LoadingBar from '@/components/LoadingBar.svelte'
  import Notice from '@/components/Notice.svelte'
  import SecretInput from '@/components/SecretInput.svelte'
  import { toaster } from '@/components/Toaster.svelte'
  import { AuthClient } from '@/lib/auth/auth-client'
  import { rememberUser } from '@/lib/auth/user-change'
  import { errorText } from '@/lib/error-text'
  import { LocalDictionaryApi } from '@/lib/api/dictionary'
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { sendTraining, syncTraining } from '@/stores/training'
  import { loadUserSettings } from '@/stores/user-settings'
  import LoaderCircle from '@lucide/svelte/icons/loader-circle'
  import LogIn from '@lucide/svelte/icons/log-in'
  import LogOut from '@lucide/svelte/icons/log-out'
  import ShieldCheck from '@lucide/svelte/icons/shield-check'
  import UserRound from '@lucide/svelte/icons/user-round'
  import { push } from 'svelte-spa-router'
  // screens that load later; what they keep on the device must be known to `rememberUser`
  import '@/stores/characters'
  import '@/stores/grammar-results'
  import '@/stores/parts'
  import '@/stores/library'
  import '@/stores/offline-cards'
  import '@/stores/measure-words'
  import '@/stores/mix-ups'
  import '@/stores/missions'
  import '@/stores/mixed-practice'
  import '@/stores/reader'
  import '@/stores/recent-searches'
  import '@/stores/suggestions'
  import '@/stores/tones'
  import '@/stores/listening'
  import '@/stores/training-sync'
  import '@/stores/user-settings'
  import '@/stores/walking'

  let username = $state('')
  let password = $state('')
  /** While signing in or out. */
  let isBusy = $state<boolean>(false)
  /** Null if nobody is signed in, undefined while it is not known. */
  let userName = $state<string | null | undefined>(undefined)
  let isChecking = $state<boolean>(true)

  async function signIn() {
    if (!username.trim() || !password.trim()) {
      toaster.error({
        title: 'Missing credentials',
        description: 'Enter both username and password.',
      })
      return
    }

    isBusy = true
    try {
      const result = await AuthClient.signIn(username.trim(), password)
      if (result?.error) {
        toaster.error({
          title: 'Not signed in',
          description: result.error.message ?? 'Invalid username or password.',
        })
        return
      }

      toaster.success({
        title: 'Signed in',
        description: `Welcome, ${username.trim()}.`,
      })
      password = ''
      userName = username.trim()
      LocalDictionaryApi.forgetSearches()
      rememberUser(username)
      FlashcardsApi.sendUnsent()
      syncTraining()
      loadUserSettings(true)
      onSuccess?.()
      push('/search')
    } catch (error) {
      toaster.error({ title: 'Not signed in', description: errorText(error) })
    } finally {
      isBusy = false
    }
  }

  async function signOut() {
    isBusy = true
    try {
      await endSession()
    } finally {
      isBusy = false
    }
  }

  async function endSession() {
    await FlashcardsApi.sendUnsent()
    // whoever signed in before the app remembered it
    const name = await AuthClient.getUserName().catch(() => null)
    if (name) rememberUser(name)
    await sendTraining()
    const result = await AuthClient.signOut().catch(() => null)
    if (!result || result.error) {
      toaster.error({
        title: 'Still signed in',
        description: 'The server could not be reached.',
      })
      return
    }
    userName = null
    LocalDictionaryApi.forgetSearches()
  }
  interface Props {
    onSuccess?: () => void
  }
  let { onSuccess }: Props = $props()

  async function check() {
    isChecking = true
    userName = await AuthClient.findUserName()
    isChecking = false
  }
  check()
</script>

{#snippet icon(Icon: typeof LogIn)}
  {#if isBusy}
    <LoaderCircle class="mr-1 size-4 animate-spin motion-reduce:animate-none" />
  {:else}
    <Icon class="mr-1 size-4" />
  {/if}
{/snippet}

<section class="relative mx-auto w-full max-w-sm p-4">
  {#if isChecking}
    <LoadingBar />
  {/if}
  <h1 class="page-title pb-4">Account</h1>
  {#if userName === undefined}
    {#if !isChecking}
      <Notice
        text="The server could not be reached."
        action="Try again"
        onAction={check}
      />
    {/if}
  {:else}
    <Card border class="p-5">
      {#if userName !== null}
        <div class="flex flex-col gap-6 w-full">
          <p>
            You are signed in as <span class="font-medium text-primary-200">
              {userName}
            </span>
          </p>
          <button
            class="btn preset-filled-primary-500 h-11"
            type="button"
            disabled={isBusy}
            onclick={signOut}
          >
            {@render icon(LogOut)}
            {isBusy ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      {:else}
        <form
          class="flex flex-col gap-10"
          onsubmit={(event) => {
            event.preventDefault()
            void signIn()
          }}
        >
          <div class="flex flex-col gap-6">
            <label class="space-y-2">
              <span class="inline-flex items-center gap-2 text-sm">
                <UserRound class="size-4" /> Username
              </span>
              <input
                class="input h-11 text-base"
                type="text"
                autocapitalize="off"
                autocomplete="username"
                placeholder="Enter username"
                bind:value={username}
              />
            </label>

            <label class="space-y-2">
              <span class="inline-flex items-center gap-2 text-sm">
                <ShieldCheck class="size-4" /> Password
              </span>
              <SecretInput
                bind:value={password}
                name="password"
                placeholder="Enter password"
                autocomplete="current-password"
              />
            </label>
          </div>
          <button
            class="btn preset-filled-primary-500 h-11"
            type="submit"
            disabled={isBusy}
          >
            {@render icon(LogIn)}
            {isBusy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      {/if}
    </Card>
  {/if}
</section>
