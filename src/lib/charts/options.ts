import type {
  BarSeriesOption,
  GridComponentOption,
  LineSeriesOption,
  TooltipComponentOption,
  XAXisComponentOption,
  YAXisComponentOption,
} from 'echarts'
import type { ComposeOption } from 'echarts/core'

export type ChartOption = ComposeOption<
  | BarSeriesOption
  | LineSeriesOption
  | GridComponentOption
  | TooltipComponentOption
> & { xAxis: XAXisComponentOption; yAxis: YAXisComponentOption }

/** Taken from the theme by `themeColors`. */
export interface ChartColors {
  main: string
  /** For what the main values are compared with. */
  context: string
  text: string
  grid: string
  surface: string
}

interface ChartData {
  /** Below the chart; only some are shown. */
  labels: string[]
  /** Which labels to show, by index. */
  isLabelShown: (index: number) => boolean
  /** The lines of the box that a tap or the mouse opens. */
  describe: (index: number) => string[]
  colors: ChartColors
}

const escapeHtml = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')

const FONT_SIZE = 12

function base({ labels, isLabelShown, describe, colors }: ChartData) {
  return {
    animationDuration: 300,
    animationDurationUpdate: 200,
    textStyle: { fontFamily: 'inherit' },
    grid: {
      left: 0,
      right: 4,
      top: 10,
      bottom: 0,
      outerBoundsMode: 'same',
      outerBoundsContain: 'axisLabel',
    },
    tooltip: {
      trigger: 'axis',
      confine: true,
      transitionDuration: 0,
      backgroundColor: colors.surface,
      borderColor: colors.grid,
      padding: [6, 10],
      textStyle: { color: colors.text, fontSize: 13 },
      formatter: (params) => {
        const [first] = Array.isArray(params) ? params : [params]
        return describe(first?.dataIndex ?? 0)
          .map(escapeHtml)
          .join('<br>')
      },
    },
    xAxis: {
      type: 'category',
      data: labels,
      axisTick: { show: false },
      axisLine: { lineStyle: { color: colors.grid } },
      axisLabel: {
        color: colors.text,
        fontSize: FONT_SIZE,
        interval: (index: number) => isLabelShown(index),
        // the first and the last one stay inside
        alignMinLabel: 'left',
        alignMaxLabel: 'right',
        hideOverlap: true,
      },
    },
    yAxis: {
      type: 'value',
      minInterval: 1,
      splitNumber: 3,
      axisLabel: { color: colors.text, fontSize: FONT_SIZE },
      splitLine: { lineStyle: { color: colors.grid } },
    },
  } satisfies ChartOption
}

export function barChart(data: ChartData & { values: number[] }): ChartOption {
  const option = base(data)
  return {
    ...option,
    tooltip: {
      ...option.tooltip,
      axisPointer: {
        type: 'shadow',
        shadowStyle: { color: data.colors.grid, opacity: 0.5 },
      },
    },
    series: [
      {
        type: 'bar',
        data: data.values,
        barMaxWidth: 24,
        barCategoryGap: '20%',
        itemStyle: { color: data.colors.main, borderRadius: [3, 3, 0, 0] },
        emphasis: { disabled: true },
      },
    ],
  }
}

/** Two lines: `values` filled in the main color, and `context` above them. */
export function areaChart(
  data: ChartData & { values: number[]; context: number[] },
): ChartOption {
  const { colors } = data
  const option = base(data)
  const line = (values: number[], color: string): LineSeriesOption => ({
    type: 'line',
    data: values,
    showSymbol: false,
    symbol: 'circle',
    symbolSize: 8,
    lineStyle: { color, width: 2 },
    itemStyle: { color },
    emphasis: { disabled: true },
  })
  return {
    ...option,
    xAxis: { ...option.xAxis, boundaryGap: false },
    tooltip: {
      ...option.tooltip,
      axisPointer: { type: 'line', lineStyle: { color: colors.text } },
    },
    series: [
      line(data.context, colors.context),
      {
        ...line(data.values, colors.main),
        areaStyle: { color: colors.main, opacity: 0.2 },
      },
    ],
  }
}
