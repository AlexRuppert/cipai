<script lang="ts">
  import LoadingBar from '@/components/LoadingBar.svelte'
  import MainButton from '@/components/MainButton.svelte'
  import Notice from '@/components/Notice.svelte'
  import ListeningVoice from '@/components/ListeningVoice.svelte'
  import NumberQuestion from '@/components/NumberQuestion.svelte'
  import ReadButton from '@/components/ReadButton.svelte'
  import RoundResult from '@/components/RoundResult.svelte'
  import SearchModeSwitch from '@/components/SearchModeSwitch.svelte'
  import SettingRow from '@/components/SettingRow.svelte'
  import SoundQuestion from '@/components/SoundQuestion.svelte'
  import SpeakQuestion from '@/components/SpeakQuestion.svelte'
  import TrainingGroups from '@/components/TrainingGroups.svelte'
  import TrainingHeader from '@/components/TrainingHeader.svelte'
  import TrainingItemSheet from '@/components/TrainingItemSheet.svelte'
  import TrainingOverview from '@/components/TrainingOverview.svelte'
  import TrainingSheet from '@/components/TrainingSheet.svelte'
  import TrainingStart from '@/components/TrainingStart.svelte'
  import VoiceHelp from '@/components/VoiceHelp.svelte'
  import WordLines from '@/components/WordLines.svelte'
  import { ListeningApi } from '@/lib/api/listening'
  import { planNumbers, planSounds, type Question } from '@/lib/listening/round'
  import { ROUND, SIDES, WORDING } from '@/lib/listening/wording'
  import { setVoicePlace } from '@/lib/speech/place'
  import {
    hasChineseVoice,
    prepareReading,
    readAloud,
    stopReading,
  } from '@/lib/speech/tts'
  import { isSettled, resultOf } from '@/lib/tones/attempts'
  import type { Skill } from '@/lib/tones/settings'
  import { groupNames, WORDING as SKILL_WORDING } from '@/lib/tones/wording'
  import { chooseItems, countGroups, isBeginner } from '@/lib/training/rounds'
  import type { ListeningDto } from '@/server/api/listening/listening.schema'
  import { isFooterHidden } from '@/stores/app'
  import {
    chooseSide,
    checkTones,
    chooseSkill,
    isCheckingTones,
    listeningProgress,
    listeningSide,
    listeningSkill,
  } from '@/stores/listening'
  import { loadListeningVoice, toReading } from '@/stores/listening-voice'
  import { canRecognize } from '@/stores/tones'
  import { syncTraining } from '@/stores/training'
  import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal'

  const side = $derived(listeningSide.value)
  const wording = $derived(WORDING[side])
  const SKILLS: Skill[] = ['hear', 'speak']
  /** Nobody else could tell whether a sound was right. */
  const skill = $derived<Skill>(
    canRecognize.value ? listeningSkill.value : 'hear',
  )
  const skillWording = $derived(SKILL_WORDING[skill])
  const names = $derived(groupNames(skill))
  const progress = $derived(listeningProgress[skill][side])
  const counts = $derived(countGroups(wording.items, progress.training))

  setVoicePlace('listening')

  let pairs = $state.raw<ListeningDto.Pair[] | null>(null)
  let hasVoice = $state<boolean>(true)
  let isLoading = $state<boolean>(true)
  let round = $state.raw<Question[]>([])
  let position = $state<number>(0)
  let missed = $state.raw<Question[]>([])
  /** Not all others: when speaking, a question can be skipped. */
  let rightCount = $state<number>(0)
  /** Whether each clear attempt to say the current one was right. */
  let attempts = $state<boolean[]>([])
  const canTrain = $derived(hasVoice || skill === 'speak')
  const current = $derived(round[position])
  const shared = $derived({
    reason: skillWording.reasons[current?.reason ?? 'refresh'],
    nextLabel: position + 1 < round.length ? 'Next' : 'Finish',
    onNext: next,
  })
  let isChoosing = $state<boolean>(false)
  let open = $state<string | null>(null)
  /** Pairs heard since the screen was opened, which come last. */
  const heard = new Set<ListeningDto.Pair>()

  $effect(() => () => {
    settle()
    stopReading()
  })
  $effect(() => {
    isFooterHidden.value = round.length > 0
    return () => (isFooterHidden.value = false)
  })

  async function load() {
    isLoading = true
    ;[pairs, hasVoice] = await Promise.all([
      pairs ?? ListeningApi.pairs(),
      hasChineseVoice('listening'),
      syncTraining(),
    ])
    isLoading = false
    void loadListeningVoice()
  }
  load()

  // Safari allows sound only during a tap, so it speaks at once
  function start() {
    settle()
    const { training } = progress
    isChoosing = false
    const items = chooseItems([...wording.items], training, ROUND[side])
    round =
      side === 'sounds'
        ? planSounds(items, training, pairs ?? [], heard)
        : planNumbers(items, training)
    position = 0
    missed = []
    rightCount = 0
    ask()
  }

  function next() {
    settle()
    position += 1
    ask()
  }

  function leave() {
    settle()
    stopReading()
    round = []
  }

  const wordOf = (question: Question) =>
    question.kind === 'sound'
      ? question.pair.words[question.asked]
      : question.number

  function speak() {
    if (current) readAloud(toReading(wordOf(current), current.draw))
  }

  function ask() {
    if (!current || skill === 'speak') stopReading()
    else speak()
    if (!current) return
    const following = round[position + 1]
    const others =
      current.kind === 'sound'
        ? [current.pair.words[current.asked ? 0 : 1]]
        : []
    void prepareReading([
      // not heard yet, if the user has to say it
      toReading(wordOf(current), current.draw),
      ...(following ? [toReading(wordOf(following), following.draw)] : []),
      ...others.map((word) => toReading(word, current.draw)),
    ])
  }

  function answer(question: Question, isRight: boolean) {
    progress.saveAnswer(question.item, isRight)
    if (isRight) rightCount += 1
    else missed = [...missed, question]
  }

  function attempt(question: Question, isRight: boolean) {
    if (isSettled(attempts)) return
    attempts.push(isRight)
    if (isSettled(attempts)) answer(question, resultOf(attempts)!)
  }

  /** Call it before the question changes: without a second attempt, the first one counts. */
  function settle() {
    if (current && attempts.length && !isSettled(attempts))
      answer(current, resultOf(attempts)!)
    attempts = []
  }
</script>

{#snippet missedRows()}
  {#each missed as question (question)}
    <li class="flex min-h-14 items-center gap-3 py-1 pr-1 pl-3">
      {#if question.kind === 'sound'}
        <span class="grid min-w-0 flex-1 gap-1 py-1">
          {#each question.pair.words as word (word.id)}
            <span class="flex items-center">
              <WordLines {word} />
              <ReadButton
                class="size-11 shrink-0"
                charText={word.charText}
                reading={toReading(word, question.draw)}
              />
            </span>
          {/each}
        </span>
      {:else}
        <span class="min-w-0 flex-1">
          {question.number.shown}
          <span class="ml-2 text-lg" lang="zh">{question.number.charText}</span>
        </span>
        <ReadButton
          class="size-11 shrink-0"
          charText={question.text}
          reading={toReading(question.number, question.draw)}
        />
      {/if}
    </li>
  {/each}
{/snippet}

{#snippet overview(title?: string)}
  <TrainingOverview
    items={wording.items}
    training={progress.training}
    {title}
    unknown={skillWording.unknown}
    nameOf={wording.nameOf}
    onSelect={(item) => (open = item)}
  />
{/snippet}

{#snippet groups()}
  <TrainingGroups
    label={`${wording.label} to train`}
    {names}
    {counts}
    group={progress.training.group}
    onChoose={progress.saveGroup}
    class="w-full max-w-sm"
  />
{/snippet}

<div class="relative flex h-full flex-col">
  {#if isLoading}
    <LoadingBar />
  {/if}
  {#if round.length}
    <h1 class="sr-only">Train listening</h1>
    <TrainingHeader
      done={position}
      total={round.length}
      choiceLabel="Listening options"
      onLeave={leave}
      onChoose={() => (isChoosing = true)}
    >
      {#if current}
        <ListeningVoice
          onChosen={() => {
            // while speaking, it could give away the answer
            if (skill === 'hear') speak()
          }}
        />
      {/if}
    </TrainingHeader>
    {#if current}
      {#key current}
        {#if skill === 'speak'}
          <SpeakQuestion
            {...shared}
            question={current}
            {hasVoice}
            {attempts}
            onAttempt={(isRight) => attempt(current, isRight)}
            onUnavailable={leave}
          />
        {:else if current.kind === 'sound'}
          <SoundQuestion
            {...shared}
            onAnswer={(isRight) => answer(current, isRight)}
            draw={current.draw}
            pair={current.pair}
            asked={current.asked}
          />
        {:else}
          <NumberQuestion
            {...shared}
            onAnswer={(isRight) => answer(current, isRight)}
            draw={current.draw}
            number={current.number}
          />
        {/if}
      {/key}
    {:else}
      <RoundResult
        right={rightCount}
        total={rightCount + missed.length}
        rows={missed.length ? missedRows : undefined}
      >
        {@render overview(skillWording.overview)}
        {#snippet actions()}
          {@render groups()}
          <MainButton isDisabled={!counts.all} onclick={start}>
            Another round
          </MainButton>
        {/snippet}
      </RoundResult>
    {/if}
  {:else}
    <div
      class="mx-auto flex min-h-15 w-full max-w-md shrink-0 items-center gap-2 py-2 pr-2 pl-4"
    >
      <h1 class="min-w-0 flex-1 truncate text-lg font-semibold text-(--screen)">
        Train listening
      </h1>
      {#if canTrain}
        <button
          type="button"
          class="btn-icon size-11 shrink-0 rounded-full hover:preset-tonal"
          aria-label="Listening options"
          title="Listening options"
          onclick={() => (isChoosing = true)}
        >
          <SlidersHorizontal class="size-5" />
        </button>
      {/if}
    </div>
    <div class="mx-auto flex w-full max-w-md shrink-0 gap-2 px-4 pb-2">
      {#if canRecognize.value}
        <SearchModeSwitch
          isWide
          value={skill}
          options={SKILLS.map((value) => ({
            value,
            label: SKILL_WORDING[value].label,
          }))}
          onChange={chooseSkill}
        />
      {/if}
      <SearchModeSwitch
        isWide
        value={side}
        options={SIDES.map((value) => ({
          value,
          label: WORDING[value].label,
        }))}
        onChange={chooseSide}
      />
    </div>
    {#if !canTrain}
      <div class="animate-rise-in mx-auto grid max-w-md gap-4 p-4">
        <p>
          This device has no Chinese voice yet, so there is nothing to hear.
        </p>
        <VoiceHelp />
        <button
          type="button"
          class="btn preset-tonal h-11 justify-self-center rounded-full px-6"
          disabled={isLoading}
          onclick={load}
        >
          Check again
        </button>
      </div>
    {:else if side === 'numbers' || pairs?.length}
      <TrainingStart
        intro={isBeginner(progress.training) ? wording.intro[skill] : undefined}
        group={progress.training.group}
        {names}
        {counts}
        what={wording.label.toLowerCase()}
        onAll={() => progress.saveGroup('all')}
        onStart={start}
      >
        {@render overview()}
      </TrainingStart>
    {:else if pairs}
      <Notice
        text="There are no words to train with, because the dictionary is empty."
      />
    {:else if !isLoading}
      <Notice
        text="The words could not be loaded."
        action="Try again"
        onAction={load}
      />
    {/if}
  {/if}
</div>

{#if isChoosing}
  <TrainingSheet
    title="Listening options"
    choices={progress.training}
    hasAny={counts.all > 0}
    nameOf={wording.nameOf}
    rules={wording.rules[skill]}
    isInRound={!!current}
    onSoon={progress.switchSoon}
    onLeaveOut={progress.switchLeftOut}
    onStart={start}
    onClose={() => (isChoosing = false)}
  >
    {#snippet groups()}
      <section>
        <h3 class="heading">{wording.label} to train</h3>
        <TrainingGroups
          label={`${wording.label} to train`}
          {names}
          {counts}
          group={progress.training.group}
          onChoose={progress.saveGroup}
        />
      </section>
      {#if side === 'sounds' && canRecognize.value}
        <SettingRow
          label="Check tones when I speak"
          hint="Shows wrong tones too. The result still counts for the sounds only."
          isOn={isCheckingTones.value}
          onSwitch={checkTones}
        />
      {/if}
    {/snippet}
  </TrainingSheet>
{/if}

{#if open}
  <TrainingItemSheet
    item={open}
    name={wording.nameOf(open)}
    unknown={skillWording.unknown}
    {progress}
    onClose={() => (open = null)}
  />
{/if}
