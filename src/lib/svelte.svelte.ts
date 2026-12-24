import type { HTMLAttributes } from 'svelte/elements'

/**
 * Base for the `Props` of components that forward HTML attributes. Deliberately
 * has no index signature, so misspelled props fail the type check.
 */
export interface CustomElement extends Omit<
  HTMLAttributes<HTMLElement>,
  'children'
> {}

export function writable<T>(initial: T) {
  let value = $state<T>(initial)

  return {
    get value() {
      return value
    },
    set value(val) {
      value = val
    },
  }
}

/** For large data that is only replaced as a whole: its parts are not made reactive. */
export function writableRaw<T>(initial: T) {
  let value = $state.raw<T>(initial)

  return {
    get value() {
      return value
    },
    set value(val) {
      value = val
    },
  }
}

export function get<T>(w: { value: T }) {
  return { ...w.value } //shallow clone
}
