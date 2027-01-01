import type { Component } from 'svelte'
import { push, replace } from 'svelte-spa-router'
import { wrap } from 'svelte-spa-router/wrap'

import LoadFailed from '@/components/LoadFailed.svelte'
import LoadingBar from '@/components/LoadingBar.svelte'
import SearchDictionary from '@/views/SearchDictionary.svelte'

/** For all screens but the first, so that the app starts with less code. */
function later(title: string, load: () => Promise<{ default: Component }>) {
  return wrap({
    asyncComponent: () => load().catch(() => ({ default: LoadFailed })),
    loadingComponent: LoadingBar,
    userData: { title },
  })
}

const loadLibrary = () => import('@/views/Library.svelte')
const loadReview = () => import('@/views/Review.svelte')

/**
 * Call after the start: most visits need them, and a tap then finds them ready. They also stay
 * complete when a new version is installed in the background.
 */
export function loadMainScreens() {
  // if this fails, opening the screen tries again
  Promise.all([loadLibrary(), loadReview()]).catch(() => {})
}

export const routes = {
  '/': wrap({ component: SearchDictionary, userData: { title: 'Search' } }),
  '/search': wrap({
    component: SearchDictionary,
    userData: { title: 'Search' },
  }),
  '/library': later('Library', loadLibrary),
  '/review': later('Review', loadReview),
  '/reader': later('Reader', () => import('@/views/Reader.svelte')),
  '/import': later('Import', () => import('@/views/ImportWords.svelte')),
  '/practice': later(
    'AI exercises',
    () => import('@/views/MixedPractice.svelte'),
  ),
  '/mix-ups': later('Mix-ups', () => import('@/views/MixUps.svelte')),
  '/mix-ups/untangle': later(
    'Untangle',
    () => import('@/views/Untangle.svelte'),
  ),
  '/tones': later('Tones', () => import('@/views/ToneTrainer.svelte')),
  '/listening': later('Listening', () => import('@/views/Listening.svelte')),
  '/walking': later('Walking', () => import('@/views/Walking.svelte')),
  '/characters': later('Characters', () => import('@/views/Characters.svelte')),
  '/characters/train': later(
    'Train characters',
    () => import('@/views/CharacterTrainer.svelte'),
  ),
  '/characters/parts': later(
    'Learn common parts',
    () => import('@/views/PartTrainer.svelte'),
  ),
  '/grammar': later('Grammar', () => import('@/views/Grammar.svelte')),
  // before the route with an id, which would match it too
  '/grammar/practice': later(
    'Practice grammar',
    () => import('@/views/GrammarPractice.svelte'),
  ),
  '/grammar/practice/measure-words': later(
    'Practice measure words',
    () => import('@/views/MeasureWordTrainer.svelte'),
  ),
  '/grammar/:id': later('Grammar', () => import('@/views/GrammarPoint.svelte')),
  '/tags': later('Tags', () => import('@/views/Tags.svelte')),
  '/lists': later('Lists', () => import('@/views/WordLists.svelte')),
  // before the route with an id, which would match it too
  '/lists/suggest': later(
    'Words for a situation',
    () => import('@/views/SuggestWords.svelte'),
  ),
  '/lists/mission': later(
    'Mission',
    () => import('@/views/MissionStart.svelte'),
  ),
  '/lists/mission/:id': later(
    'Mission',
    () => import('@/views/Mission.svelte'),
  ),
  '/lists/:id': later('List', () => import('@/views/WordList.svelte')),
  '/statistics': later('Statistics', () => import('@/views/Statistics.svelte')),
  '/settings': later('Settings', () => import('@/views/Settings.svelte')),
  '/login': later('Login', () => import('@/views/Login.svelte')),
}

let firstRoute: string | null = null
let lastRoute: string | null = null
/** Call for each screen that is shown. */
export function noteRoute(route: string) {
  firstRoute ??= route
  lastRoute = route
}

/**
 * Ends a training: to where the user came from, so that going back does not open it again. If the app
 * was opened with it, there is nothing before it, and the user gets to `fallback`.
 */
export function leaveTo(fallback: keyof typeof routes) {
  if (firstRoute === lastRoute) replace(fallback)
  else history.back()
}

export function goRoute(path: keyof typeof routes) {
  push(path)
}
