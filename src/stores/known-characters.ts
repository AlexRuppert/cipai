import { CharactersApi } from '@/lib/api/characters'
import { onOtherUser } from '@/lib/auth/user-change'
import type { KnownCharacters } from '@/lib/suggestions/shared-characters'
import { writable } from '@/lib/svelte.svelte'

/** For the hint that a character is known with another reading. Empty until it is loaded. */
export const knownCharacters = writable<KnownCharacters>(new Map())

onOtherUser(() => (knownCharacters.value = new Map()))

/** The hint is only an addition, so a failure keeps what was loaded before. */
export async function loadKnownCharacters() {
  const known = await CharactersApi.known()
  if (known)
    knownCharacters.value = new Map(
      known.map(({ char, readings }) => [char, readings]),
    )
}
