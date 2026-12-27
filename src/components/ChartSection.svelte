<!-- A chart with a title, a sentence that says the main thing, and its numbers as a table. -->
<script lang="ts">
  import type { ChartColors, ChartOption } from '@/lib/charts/options'
  import ChevronDown from '@lucide/svelte/icons/chevron-down'
  import type { Snippet } from 'svelte'
  import Chart from './Chart.svelte'

  interface Props {
    title: string
    summary: string
    getOption: (colors: ChartColors) => ChartOption
    columns: string[]
    rows: (string | number)[][]
    /** Between the summary and the chart, such as a legend. */
    children?: Snippet
  }
  let { title, summary, getOption, columns, rows, children }: Props = $props()

  let isTableOpen = $state<boolean>(false)
</script>

<section class="grid grid-cols-[minmax(0,1fr)] gap-2">
  <h2 class="heading text-lg">{title}</h2>
  <p class="text-sm opacity-70">{summary}</p>
  {@render children?.()}
  <Chart {getOption} />
  <details bind:open={isTableOpen}>
    <summary
      class="flex h-11 w-fit cursor-pointer list-none items-center gap-1 pr-3 text-sm opacity-70 [&::-webkit-details-marker]:hidden"
    >
      <ChevronDown
        class={[
          'size-4 transition-transform motion-reduce:transition-none',
          isTableOpen && 'rotate-180',
        ]}
      />
      Numbers
      <span class="sr-only">of “{title}”</span>
    </summary>
    {#if isTableOpen}
      <table class="w-full text-sm tabular-nums">
        <thead>
          <tr class="text-left opacity-70">
            {#each columns as column, i (column)}
              <th scope="col" class={['py-1 font-normal', i && 'text-right']}>
                {column}
              </th>
            {/each}
          </tr>
        </thead>
        <tbody class="divide-y divide-surface-500/20">
          {#each rows as [name, ...values] (name)}
            <tr>
              <th scope="row" class="py-1 text-left font-normal">{name}</th>
              {#each values as value, i (i)}
                <td class="py-1 text-right">{value}</td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    {/if}
  </details>
</section>
