import type { User } from 'better-auth'

export const deriveUserHelper = (all: any & { user: User }) => {
  return {
    user: all.user as User,
  }
}
