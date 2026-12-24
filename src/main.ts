import { mount } from 'svelte'
import './app.css'
import App from './App.svelte'

// The code of a screen is missing once a new version was installed in the background. The
// new version has it. A review is not interrupted: there, only a detail is missing.
let isOutdated = false
const { serviceWorker } = navigator
if (serviceWorker?.controller) {
  serviceWorker.addEventListener('controllerchange', () => (isOutdated = true))
}
window.addEventListener('vite:preloadError', () => {
  if (isOutdated && !location.hash.startsWith('#/review')) location.reload()
})

const app = mount(App, {
  target: document.getElementById('app')!,
})

export default app
