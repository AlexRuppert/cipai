import { format, isThisYear } from 'date-fns'

/** Such as "24 Dec", with the year only if it is not the current one. */
export const shortDate = (date: Date) =>
  format(date, isThisYear(date) ? 'd MMM' : 'd MMM yyyy')
