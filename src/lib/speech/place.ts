import { getContext, setContext } from 'svelte'
import type { Place } from './voice-settings'

const CONTEXT = Symbol('where something is read aloud')

/** For a screen where everything is read by the voice chosen for it, also in its popups. */
export const setVoicePlace = (place: Place) => setContext(CONTEXT, place)

/** For a component: the place of its screen, or its own if the screen has none. */
export const getVoicePlace = (own: Place): Place =>
  getContext<Place | undefined>(CONTEXT) ?? own
