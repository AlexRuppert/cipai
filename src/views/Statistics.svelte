<script lang="ts">
  import Achievements from '@/components/Achievements.svelte'
  import ChartSection from '@/components/ChartSection.svelte'
  import LevelBars from '@/components/LevelBars.svelte'
  import LoadingBar from '@/components/LoadingBar.svelte'
  import RememberedBars from '@/components/RememberedBars.svelte'
  import { StatisticsApi } from '@/lib/api/statistics'
  import { areaChart, barChart } from '@/lib/charts/options'
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import { DIFFICULT } from '@/lib/flashcard/filter'
  import { planPath } from '@/lib/flashcard/session-plan'
  import {
    byWeek,
    count,
    fullDay,
    headline,
    longDay,
    shortDay,
    sumReviews,
  } from '@/lib/statistics/texts'
  import { goRoute } from '@/routes'
  import type {
    ProgressDto,
    StatisticsDto,
  } from '@/server/api/statistics/statistics.schema'
  import { library } from '@/stores/library'
  import { Dumbbell } from '@lucide/svelte'
  import { SegmentedControl } from '@skeletonlabs/skeleton-svelte'
  import { push } from 'svelte-spa-router'

  type Range = 'month' | 'year'
  const MONTH_DAYS = 30
  /** A line needs a few days to say something. */
  const GROWTH_DAYS = 3

  let data = $state.raw<StatisticsDto.Output | null>(null)
  let progress = $state.raw<ProgressDto.Output['progress']>(null)
  let isLoading = $state<boolean>(true)
  let range = $state<Range>('month')

  const numbers = $derived(data && headline(data))
  const activity = $derived.by(() => {
    const days = data?.days ?? []
    if (range === 'year') return byWeek(days)
    return days.slice(-MONTH_DAYS)
  })
  const hasRemembered = $derived(
    !!data?.remembered.some(({ answers }) => answers > 0),
  )

  async function load() {
    isLoading = true
    ;[data, progress] = await Promise.all([
      StatisticsApi.get(),
      StatisticsApi.getProgress(),
    ])
    isLoading = false
  }

  function showLevel(level: number) {
    Object.assign(library.value, {
      mode: 'all',
      text: '',
      filter: { levels: [level] },
    })
    goRoute('/library')
  }

  const practice = () =>
    push(
      planPath({
        only: DIFFICULT,
        names: ['Often forgotten'],
        isPractice: true,
      }),
    )

  /** Every seventh day, counted from the end that matters. */
  const weekly = (offset: number) => (index: number) => index % 7 === offset
  const activityLabel = (day: string) =>
    range === 'year' ? `Week of ${shortDay(day)}` : longDay(day)

  load()
</script>

{#snippet tile(label: string, value: number, note: string)}
  <div class="grid content-start gap-0.5 rounded-lg bg-surface-500/10 p-3">
    <dt class="text-xs opacity-70">{label}</dt>
    <dd class="text-2xl font-semibold">{value.toLocaleString('en')}</dd>
    <dd class="text-xs opacity-70">{note}</dd>
  </div>
{/snippet}

{#snippet notice(text: string, action: string, onAction: () => void)}
  <div class="flex flex-col items-center gap-4 py-4">
    <p class="text-center opacity-70">{text}</p>
    <button
      type="button"
      class="btn preset-tonal h-11 rounded-full px-6"
      onclick={onAction}
    >
      {action}
    </button>
  </div>
{/snippet}

{#snippet legend(color: string, label: string)}
  <span class="flex items-center gap-1.5">
    <span class={['h-0.5 w-4 rounded', color]}></span>
    {label}
  </span>
{/snippet}

<div class="relative mx-auto min-h-full w-full max-w-2xl p-4">
  {#if isLoading}
    <LoadingBar />
  {/if}
  <h1 class="pb-4 text-2xl font-semibold">Statistics</h1>
  {#if data && numbers}
    {const { forecast, growth, forgotten, levels } = $derived(data)}
    <div class="animate-rise-in grid grid-cols-[minmax(0,1fr)] gap-8">
      {#if numbers.total === 0}
        {@render notice('Your library is empty.', 'Find words to add', () =>
          goRoute('/search'),
        )}
      {:else}
        <dl class="grid grid-cols-3 gap-2">
          {@render tile('Known words', numbers.known, `of ${numbers.total}`)}
          {@render tile('Last 7 days', numbers.lastWeek, 'reviews')}
          {@render tile('Next 7 days', numbers.nextWeek, 'reviews')}
        </dl>

        {#if progress}
          <Achievements {progress} />
        {/if}

        {#if numbers.hasReviews}
          <ChartSection
            title="What you did"
            summary={range === 'year'
              ? `${count(sumReviews(activity), 'review')} in the last 12 months, by week.`
              : `${count(sumReviews(activity), 'review')} in the last ${MONTH_DAYS} days.`}
            getOption={(colors) =>
              barChart({
                colors,
                labels: activity.map(({ day }) => shortDay(day)),
                isLabelShown:
                  range === 'year'
                    ? (i) => i % Math.ceil(activity.length / 4) === 0
                    : weekly((MONTH_DAYS - 1) % 7),
                values: activity.map(({ reviews }) => reviews),
                describe: (i) => {
                  const { day, reviews } = activity[i]!
                  const words = data?.days.find((d) => d.day === day)?.words
                  return [
                    activityLabel(day),
                    count(reviews, 'review') +
                      (range === 'month' && words
                        ? `, ${count(words, 'word')}`
                        : ''),
                  ]
                },
              })}
            columns={[range === 'year' ? 'Week' : 'Day', 'Reviews']}
            rows={activity
              .map(({ day, reviews }) => [activityLabel(day), reviews])
              .toReversed()}
          >
            {#if data.days.length > MONTH_DAYS}
              <SegmentedControl
                value={range}
                onValueChange={({ value }) => (range = value as Range)}
                class="w-full"
              >
                <SegmentedControl.Control class="rounded-full border-0 p-0.5">
                  <SegmentedControl.Indicator class="rounded-full" />
                  {#each [['month', '30 days'], ['year', '12 months']] as [value, label] (value)}
                    <SegmentedControl.Item value={value!} class="h-10 flex-1">
                      <SegmentedControl.ItemText class="text-sm">
                        {label}
                      </SegmentedControl.ItemText>
                      <SegmentedControl.ItemHiddenInput />
                    </SegmentedControl.Item>
                  {/each}
                </SegmentedControl.Control>
              </SegmentedControl>
            {/if}
          </ChartSection>

          <ChartSection
            title="What is coming"
            summary={`${forecast.dueNow > 0 ? `${count(forecast.dueNow, 'review')} due now. ` : ''}Every review adds a later one, so days further away will still grow.${levels[0]! > 0 ? ' New words are not included.' : ''}`}
            getOption={(colors) =>
              barChart({
                colors,
                labels: forecast.days.map(({ day }, i) =>
                  i ? shortDay(day) : 'Today',
                ),
                isLabelShown: weekly(0),
                values: forecast.days.map(({ reviews }) => reviews),
                describe: (i) => [
                  i ? longDay(forecast.days[i]!.day) : 'Today',
                  count(forecast.days[i]!.reviews, 'review'),
                ],
              })}
            columns={['Day', 'Reviews']}
            rows={forecast.days.map(({ day, reviews }, i) => [
              i ? longDay(day) : 'Today',
              reviews,
            ])}
          />
        {:else}
          {@render notice(
            'Charts appear here after your first review.',
            'Start a review',
            () => goRoute('/review'),
          )}
        {/if}

        <section class="grid gap-2">
          <h2 class="text-lg font-medium">How well you know your words</h2>
          <p class="text-sm opacity-70">
            Known words are at least Familiar: you should still know them after
            a week. Tap a level to see its words.
          </p>
          <LevelBars {levels} onChoose={showLevel} />
        </section>

        {#if hasRemembered}
          <section class="grid gap-2">
            <h2 class="text-lg font-medium">What you remember</h2>
            <p class="text-sm opacity-70">
              Learned answers that you still knew when they came up, in the last
              90 days. The line marks the {Math.round(data.retention * 100)}%
              you chose in the settings.
            </p>
            <RememberedBars
              skills={data.remembered}
              retention={data.retention}
            />
          </section>
        {/if}

        {#if growth.length >= GROWTH_DAYS && numbers.hasReviews}
          <ChartSection
            title="How your library grew"
            summary={`Since ${fullDay(growth[0]!.day)}. Words you removed are not included.`}
            getOption={(colors) =>
              areaChart({
                colors,
                labels: growth.map(({ day }) => shortDay(day)),
                isLabelShown: (i) => i % Math.ceil(growth.length / 4) === 0,
                values: growth.map(({ known }) => known),
                context: growth.map(({ words }) => words),
                describe: (i) => {
                  const { day, words, known } = growth[i]!
                  return [fullDay(day), count(words, 'word'), `${known} known`]
                },
              })}
            columns={['Day', 'Words', 'Known']}
            rows={growth
              .map(({ day, words, known }) => [fullDay(day), words, known])
              .toReversed()}
          >
            <p class="flex gap-4 text-sm">
              {@render legend('bg-surface-200', 'In your library')}
              {@render legend('bg-primary-400', 'Known')}
            </p>
          </ChartSection>
        {/if}

        {#if forgotten.words.length > 0}
          <section class="grid gap-2">
            <h2 class="text-lg font-medium">Often forgotten</h2>
            <ul
              class="divide-y divide-surface-500/20 rounded-lg bg-surface-500/10"
            >
              {#each forgotten.words as word (word.id)}
                <li class="flex items-center gap-3 px-3 py-2">
                  <div class="min-w-0 grow">
                    <span class="text-lg">{word.charText}</span>
                    <span class="ml-1 opacity-70">
                      {convertPinyinToToneMarks(word.pinyinText)}
                    </span>
                    <span class="block truncate text-sm opacity-60">
                      {word.definitions.join(' / ')}
                    </span>
                  </div>
                  <span class="shrink-0 text-sm opacity-70">
                    {count(word.timesForgotten, 'time')}
                  </span>
                </li>
              {/each}
            </ul>
            {#if forgotten.toPractice > 0}
              <button
                type="button"
                class="btn preset-tonal-primary h-11 justify-self-center rounded-full px-6"
                onclick={practice}
              >
                <Dumbbell class="size-4" />
                Practice words you often forget ({forgotten.toPractice})
              </button>
            {:else}
              <p class="text-sm opacity-70">
                They come up in your next review.
              </p>
            {/if}
          </section>
        {/if}
      {/if}
    </div>
  {:else if !isLoading}
    {@render notice('Your statistics could not be loaded.', 'Try again', load)}
  {/if}
</div>
