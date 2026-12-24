import type { ChartColors } from './options'

/** ECharts cannot read the oklch colors of the theme, so the browser converts them. */
function toRgb(variable: string, context: CanvasRenderingContext2D): string {
  const style = getComputedStyle(document.documentElement)
  context.fillStyle = style.getPropertyValue(variable)
  context.fillRect(0, 0, 1, 1)
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data
  return `rgb(${r}, ${g}, ${b})`
}

export function themeColors(): ChartColors {
  const context = document.createElement('canvas').getContext('2d')!
  return {
    main: toRgb('--color-primary-400', context),
    context: toRgb('--color-surface-200', context),
    text: toRgb('--color-surface-300', context),
    grid: toRgb('--color-surface-800', context),
    surface: toRgb('--color-surface-900', context),
  }
}
