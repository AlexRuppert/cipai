<script lang="ts">
  import Card from '@/components/Card.svelte'
  import LoadingBar from '@/components/LoadingBar.svelte'
  import Notice from '@/components/Notice.svelte'
  import { toaster } from '@/components/Toaster.svelte'
  import { AuthClient } from '@/lib/auth/auth-client'
  import { rememberUser } from '@/lib/auth/user-change'
  import { LocalDictionaryApi } from '@/lib/api/dictionary'
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { sendTraining, syncTraining } from '@/stores/training'
  import { loadUserSettings } from '@/stores/user-settings'
  import Eye from '@lucide/svelte/icons/eye'
  import EyeOff from '@lucide/svelte/icons/eye-off'
  import LoaderCircle from '@lucide/svelte/icons/loader-circle'
  import LogIn from '@lucide/svelte/icons/log-in'
  import LogOut from '@lucide/svelte/icons/log-out'
  import ShieldCheck from '@lucide/svelte/icons/shield-check'
  import UserRound from '@lucide/svelte/icons/user-round'
  import { push } from 'svelte-spa-router'
  // screens that load later; what they keep on the device must be known to `rememberUser`
  import '@/stores/characters'
  import '@/stores/grammar-results'
  import '@/stores/library'
  import '@/stores/mixed-practice'
  import '@/stores/reader'
  import '@/stores/recent-searches'
  import '@/stores/tones'
  import '@/stores/training-sync'

  let username = $state('')
  let password = $state('')
  let revealPassword = $state(false)
  let isSubmitting = $state(false)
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

    isSubmitting = true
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
      const message = error instanceof Error ? error.message : 'Unknown error'
      toaster.error({
        title: 'Not signed in',
        description: message,
      })
    } finally {
      isSubmitting = false
    }
  }

  async function signOut() {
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

<section class="relative mx-auto w-full max-w-sm p-4 sm:p-6 lg:p-8">
  {#if isChecking}
    <LoadingBar />
  {/if}
  <h1 class="mb-3 text-2xl font-semibold tracking-tight">Account</h1>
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
            class="btn btn-xl preset-filled-primary-50-950 h-11"
            type="button"
            onclick={() => signOut()}
          >
            <LogOut class="mr-1 size-4" />
            Sign out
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
              <div class="flex gap-2">
                <input
                  class="input h-11 text-base"
                  type={revealPassword ? 'text' : 'password'}
                  autocomplete="current-password"
                  placeholder="Enter password"
                  bind:value={password}
                />
                <button
                  class="btn-icon size-11 shrink-0 hover:preset-tonal"
                  type="button"
                  title={revealPassword ? 'Hide password' : 'Reveal password'}
                  aria-label={revealPassword
                    ? 'Hide password'
                    : 'Reveal password'}
                  onclick={() => (revealPassword = !revealPassword)}
                >
                  {#if revealPassword}
                    <EyeOff class="size-4" />
                  {:else}
                    <Eye class="size-4" />
                  {/if}
                </button>
              </div>
            </label>
          </div>
          <button
            class="btn btn-xl preset-filled-primary-50-950 h-11"
            type="submit"
            disabled={isSubmitting}
          >
            {#if isSubmitting}
              <LoaderCircle class="mr-1 size-4 animate-spin" />
            {:else}
              <LogIn class="mr-1 size-4" />
            {/if}
            {isSubmitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
      {/if}
    </Card>
  {/if}
</section>
