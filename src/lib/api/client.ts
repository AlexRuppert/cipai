import type { App } from '@/server/app'
import { treaty } from '@elysia/eden'

/** Typed client for the server API; use it through the classes in this folder. */
export const client = treaty<App>(window.location.origin)
