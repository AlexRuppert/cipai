<!--
  Draws one chart. ECharts is loaded with the first one. The picture is hidden from screen
  readers: put the numbers next to it, as `ChartSection` does.
-->
<script lang="ts">
  import type { Chart } from '@/lib/charts/echarts'
  import type { ChartColors, ChartOption } from '@/lib/charts/options'
  import { themeColors } from '@/lib/charts/theme'
  import type { Attachment } from 'svelte/attachments'

  interface Props {
    getOption: (colors: ChartColors) => ChartOption
  }
  let { getOption }: Props = $props()

  let chart = $state.raw<Chart | null>(null)
  let hasFailed = $state<boolean>(false)

  const colors = themeColors()
  const option = $derived({
    ...getOption(colors),
    animation: !matchMedia('(prefers-reduced-motion: reduce)').matches,
  })

  const draw: Attachment<HTMLElement> = (element) => {
    let created: Chart | undefined
    const resize = new ResizeObserver(() => created?.resize())
    // a tap elsewhere closes the box with the values
    const hideValues = ({ target }: PointerEvent) => {
      if (!element.contains(target as Node))
        created?.dispatchAction({ type: 'hideTip' })
    }
    const isGone = new AbortController()
    const { signal } = isGone
    document.addEventListener('pointerdown', hideValues, { signal })

    import('@/lib/charts/echarts').then(
      ({ createChart }) => {
        if (signal.aborted) return
        created = createChart(element)
        resize.observe(element)
        chart = created
      },
      () => (hasFailed = true),
    )
    return () => {
      isGone.abort()
      resize.disconnect()
      created?.dispose()
      chart = null
    }
  }

  $effect(() => {
    chart?.setOption(option, { notMerge: true })
  })
</script>

{#if hasFailed}
  <p class="py-4 text-sm opacity-70">
    The chart could not be loaded. The numbers are in the table below.
  </p>
{:else}
  <!-- the size is set before, so that nothing moves when the chart appears -->
  <div class="h-44 w-full touch-pan-y" aria-hidden="true" {@attach draw}></div>
{/if}
