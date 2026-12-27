import type { Component } from 'svelte'
import { push } from 'svelte-spa-router'
import { wrap } from 'svelte-spa-router/wrap'

import LoadFailed from '@/components/LoadFailed.svelte'
import LoadingBar from '@/components/LoadingBar.svelte'
import Library from '@/views/Library.svelte'
import Review from '@/views/Review.svelte'
import SearchDictionary from '@/views/SearchDictionary.svelte'

/** For screens that few visits need, so that the app starts with less code. */
function later(title: string, load: () => Promise<{ default: Component }>) {
  return wrap({
    asyncComponent: () => load().catch(() => ({ default: LoadFailed })),
    loadingComponent: LoadingBar,
    userData: { title },
  })
}

export const routes = {
  '/': wrap({ component: SearchDictionary, userData: { title: 'Search' } }),
  '/search': wrap({
    component: SearchDictionary,
    userData: { title: 'Search' },
  }),
  '/library': wrap({
    component: Library,
    userData: { title: 'Library' },
  }),
  '/review': wrap({
    component: Review,
    userData: { title: 'Review' },
  }),
  '/reader': later('Reader', () => import('@/views/Reader.svelte')),
  '/import': later('Import', () => import('@/views/ImportWords.svelte')),
  '/practice': later(
    'Mixed practice',
    () => import('@/views/MixedPractice.svelte'),
  ),
  '/tones': later('Tones', () => import('@/views/ToneTrainer.svelte')),
  '/characters': later('Characters', () => import('@/views/Characters.svelte')),
  '/characters/train': later(
    'Train characters',
    () => import('@/views/CharacterTrainer.svelte'),
  ),
  '/grammar': later('Grammar', () => import('@/views/Grammar.svelte')),
  // before the route with an id, which would match it too
  '/grammar/practice': later(
    'Practice grammar',
    () => import('@/views/GrammarPractice.svelte'),
  ),
  '/grammar/:id': later('Grammar', () => import('@/views/GrammarPoint.svelte')),
  '/tags': later('Tags', () => import('@/views/Tags.svelte')),
  '/lists': later('Lists', () => import('@/views/WordLists.svelte')),
  '/lists/:id': later('List', () => import('@/views/WordList.svelte')),
  '/statistics': later('Statistics', () => import('@/views/Statistics.svelte')),
  '/settings': later('Settings', () => import('@/views/Settings.svelte')),
  '/login': later('Login', () => import('@/views/Login.svelte')),
}

let firstRoute: string | null = null
/** Call for each screen that is shown. */
export const noteRoute = (route: string) => void (firstRoute ??= route)

/** To where the user came from. If the app was opened in the review, there is nothing before it. */
export function leaveReview() {
  if (firstRoute === '/review') goRoute('/library')
  else history.back()
}

export function goRoute(path: keyof typeof routes) {
  push(path)
}
