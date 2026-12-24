import { push } from 'svelte-spa-router'
import { wrap } from 'svelte-spa-router/wrap'

import LoadFailed from '@/components/LoadFailed.svelte'
import LoadingBar from '@/components/LoadingBar.svelte'
import Library from '@/views/Library.svelte'
import Login from '@/views/Login.svelte'
import Review from '@/views/Review.svelte'
import SearchDictionary from '@/views/SearchDictionary.svelte'
import Settings from '@/views/Settings.svelte'
import Tags from '@/views/Tags.svelte'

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
  '/tags': wrap({ component: Tags, userData: { title: 'Tags' } }),
  // not part of the start, because few visits need it
  '/statistics': wrap({
    asyncComponent: () =>
      import('@/views/Statistics.svelte').catch(() => ({
        default: LoadFailed,
      })),
    loadingComponent: LoadingBar,
    userData: { title: 'Statistics' },
  }),
  '/settings': wrap({ component: Settings, userData: { title: 'Settings' } }),
  '/login': wrap({ component: Login, userData: { title: 'Login' } }),
}

export function goRoute(path: keyof typeof routes) {
  push(path)
}
