import type { ChartColors } from './options'

const createContext = () => document.createElement('canvas').getContext('2d')!

/** Libraries cannot read the oklch colors of the theme, so the browser converts them. */
export function themeColor(
  variable: string,
  context = createContext(),
): string {
  const style = getComputedStyle(document.documentElement)
  context.fillStyle = style.getPropertyValue(variable)
  context.fillRect(0, 0, 1, 1)
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data
  return `rgb(${r}, ${g}, ${b})`
}

export function themeColors(): ChartColors {
  const context = createContext()
  return {
    main: themeColor('--color-primary-400', context),
    context: themeColor('--color-surface-200', context),
    text: themeColor('--color-surface-300', context),
    grid: themeColor('--color-surface-800', context),
    surface: themeColor('--color-surface-900', context),
  }
}
