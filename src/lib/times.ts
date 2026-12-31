/** How the server writes a `Date`. */
const TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/

/** For `JSON.parse`: only exact times become dates, not a tag called "24/12/2026". */
export const reviveTimes = (_: string, value: unknown) =>
  typeof value === 'string' && TIME.test(value) ? new Date(value) : value
