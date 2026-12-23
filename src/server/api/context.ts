import type { User } from 'better-auth'

/** Exposes the user resolved by `authMacro`, which each controller is mounted behind. */
export const deriveUserHelper = (context: object) => ({
  user: (context as { user: User }).user,
})
