<script lang="ts">
  import Card from '@/components/Card.svelte'
  import { toaster } from '@/components/Toaster.svelte'
  import { AuthClient } from '@/lib/auth/auth-client'
  import { rememberUser } from '@/lib/auth/user-change'
  import { LocalDictionaryApi } from '@/lib/api/dictionary'
  import { FlashcardsApi } from '@/lib/api/flashcards'
  import { loadUserSettings } from '@/stores/user-settings'
  import {
    Eye,
    EyeOff,
    LoaderCircle,
    LogIn,
    LogOut,
    ShieldCheck,
    UserRound,
  } from '@lucide/svelte'
  import { push } from 'svelte-spa-router'
  // screens that load later; what they keep on the device must be known to `rememberUser`
  import '@/stores/reader'
  import '@/stores/tones'

  let username = $state('')
  let password = $state('')
  let revealPassword = $state(false)
  let isSubmitting = $state(false)
  let isLoggedIn = $state(false)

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
          title: 'Login failed',
          description: result.error.message ?? 'Invalid username or password.',
        })
        return
      }

      toaster.success({
        title: 'Signed in',
        description: `Welcome, ${username.trim()}.`,
      })
      password = ''
      isLoggedIn = true
      LocalDictionaryApi.forgetSearches()
      rememberUser(username)
      FlashcardsApi.sendUnsent()
      loadUserSettings(true)
      onSuccess?.()
      push('/search')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error'
      toaster.error({
        title: 'Login failed',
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
    const result = await AuthClient.signOut().catch(() => null)
    if (!result || result.error) {
      toaster.error({
        title: 'Still signed in',
        description: 'The server could not be reached.',
      })
      return
    }
    isLoggedIn = false
    LocalDictionaryApi.forgetSearches()
  }
  interface Props {
    onSuccess?: () => void
  }
  let { onSuccess }: Props = $props()

  $effect(() => {
    ;(async function () {
      isLoggedIn = await AuthClient.isLoggedIn()
    })()
  })
</script>

<section class="mx-auto w-full max-w-sm p-4 sm:p-6 lg:p-8">
  <Card border class="p-5">
    {#if isLoggedIn}
      {const userName = $derived(await AuthClient.getUserName())}
      <div class="flex flex-col gap-6 w-full">
        <p>
          You are already logged in as <span
            class="font-medium text-primary-200"
          >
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
      <div>
        <p
          class="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.2em] text-primary-400"
        >
          <ShieldCheck class="size-4" />
          Authentication
        </p>
        <h1 class="mt-2 text-2xl font-semibold tracking-tight">Login</h1>
      </div>

      <form
        class="mt-6 flex flex-col gap-10"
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
</section>
