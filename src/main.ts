import { mount } from 'svelte'
import './app.css'
import App from './App.svelte'
import { loadMainScreens } from './routes'
import { keepStorage } from './stores/app'

// The code of a screen is missing once a new version was installed in the background. The
// new version has it. A review or a round for walking is not interrupted: there, only a detail is missing.
let isOutdated = false
const { serviceWorker } = navigator
if (serviceWorker?.controller) {
  serviceWorker.addEventListener('controllerchange', () => (isOutdated = true))
}
window.addEventListener('vite:preloadError', () => {
  if (isOutdated && !/^#\/(review|walking)/.test(location.hash))
    location.reload()
})

// An installed app is resumed for days without loading the page, which is when the browser
// looks for a new version by itself.
const UPDATE_CHECK_MS = 60 * 60 * 1000
let lastCheck = Date.now()
async function lookForUpdate() {
  if (document.visibilityState !== 'visible') return
  if (Date.now() - lastCheck < UPDATE_CHECK_MS) return
  lastCheck = Date.now()
  try {
    await (await serviceWorker?.getRegistration())?.update()
  } catch {
    // no connection; the next time is soon enough
  }
}
document.addEventListener('visibilitychange', lookForUpdate)

keepStorage()

/** Dictionary data was kept there before; now it is only in memory. */
async function deleteOldCaches() {
  try {
    for (const name of await caches.keys())
      if (name.startsWith('api-cache-')) await caches.delete(name)
  } catch {
    // they only take room
  }
}
deleteOldCaches()

// Skeleton's toasts and popups cause this warning, which has no effect here: the async mode of
// Svelte is on. The same warning about our own code still appears.
if (import.meta.env.DEV) {
  const warn = console.warn
  console.warn = (...args: unknown[]) => {
    const isFromSkeleton =
      String(args[0]).includes('flush_sync_ignored') &&
      /flushSync.*\n.*skeleton/.test(new Error().stack ?? '')
    if (!isFromSkeleton) warn(...args)
  }
}

const app = mount(App, {
  target: document.getElementById('app')!,
})

// Safari may lack requestIdleCallback
setTimeout(loadMainScreens, 500)

export default app
