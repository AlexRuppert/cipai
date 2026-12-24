// The only file that loads ECharts. Import it with `import()`, so that it stays out of the
// app until a chart is shown, and add only the parts that are used.
import { BarChart, LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import { init, use } from 'echarts/core'
import { SVGRenderer } from 'echarts/renderers'

use([BarChart, LineChart, GridComponent, TooltipComponent, SVGRenderer])

/** SVG stays sharp and needs less memory than a canvas on phones. */
export const createChart = (element: HTMLElement) =>
  init(element, null, { renderer: 'svg' })

export type Chart = ReturnType<typeof createChart>
