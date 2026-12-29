<script lang="ts">
  import CharacterChoice from '@/components/CharacterChoice.svelte'
  import CharacterRecall from '@/components/CharacterRecall.svelte'
  import CharacterRoundResult from '@/components/CharacterRoundResult.svelte'
  import CharacterSheet from '@/components/CharacterSheet.svelte'
  import CharacterTrainingSheet from '@/components/CharacterTrainingSheet.svelte'
  import LoadingBar from '@/components/LoadingBar.svelte'
  import Notice from '@/components/Notice.svelte'
  import TrainingHeader from '@/components/TrainingHeader.svelte'
  import { CharactersApi } from '@/lib/api/characters'
  import {
    chooseCharacters,
    reasonFor,
    usedGroup,
  } from '@/lib/characters/training'
  import type { Reason } from '@/lib/training/choices'
  import { goRoute, leaveTo } from '@/routes'
  import { syncTraining } from '@/stores/training'
  import type { CharactersDto } from '@/server/api/characters/characters.schema'
  import {
    characterOverview,
    characterTraining,
    saveCharacterAnswer,
  } from '@/stores/characters'

  type Character = CharactersDto.Character

  const REASONS: Record<Reason, string> = {
    chosen: 'You chose it',
    missed: 'Missed lately',
    new: 'Not trained yet',
    learning: 'Still learning',
    refresh: 'To refresh',
  }

  /** What can be asked; only the questions of one round are loaded in full. */
  let trainable = $state.raw<CharactersDto.Trainable | null>(null)
  let hasFailed = $state<boolean>(false)
  let isLoading = $state<boolean>(true)
  let round = $state.raw<CharactersDto.Round | null>(null)
  let position = $state<number>(0)
  let missed = $state.raw<Character[]>([])
  /** As they were before the round, because the answers change them. */
  let reasons = $state.raw<ReadonlyMap<string, Reason>>(new Map())
  /** Whether the chosen group had no characters for this round. */
  let isFromAll = $state<boolean>(false)
  let isChoosing = $state<boolean>(false)
  let open = $state.raw<Character | null>(null)

  const questions = $derived(round?.questions ?? [])
  const words = $derived(new Map(round?.words.map((w) => [w.id, w])))
  const glosses = $derived(new Map(round?.glosses.map((g) => [g.char, g])))
  const current = $derived(questions[position])

  async function start() {
    isChoosing = false
    isLoading = true
    // the result stays until the next round is there, but a question would still take answers
    if (current) round = null
    trainable ??= await loadTrainable()
    const all = trainable ?? []
    const training = characterTraining.value
    const chosen = chooseCharacters(all, training)
    const loaded = chosen.length
      ? await CharactersApi.round(chosen.map(({ char }) => char))
      : null
    isLoading = false
    hasFailed = !trainable || (chosen.length > 0 && !loaded)
    if (hasFailed) return
    round = loaded
    reasons = new Map(chosen.map((c) => [c.char, reasonFor(c, training)]))
    isFromAll = usedGroup(all, training) !== training.group
    position = 0
    missed = []
  }

  const loadTrainable = async () =>
    characterOverview.value?.characters.filter((c) => c.isReviewed) ??
    (await CharactersApi.trainable())

  async function load() {
    // with what was answered on other devices
    ;[trainable] = await Promise.all([loadTrainable(), syncTraining()])
    await start()
  }
  load()

  function answer(character: Character, isRight: boolean) {
    saveCharacterAnswer(character.char, isRight)
    if (!isRight) missed = [...missed, character]
  }

  const next = () => (position += 1)
</script>

<div class="relative flex h-full flex-col">
  {#if isLoading}
    <LoadingBar />
  {/if}
  <h1 class="sr-only">Train characters</h1>
  <TrainingHeader
    done={position}
    total={questions.length}
    choiceLabel="Which characters are asked"
    onLeave={() => leaveTo('/characters')}
    onChoose={trainable?.length && !isLoading
      ? () => (isChoosing = true)
      : undefined}
  />
  {#if isFromAll && current && position === 0}
    <p class="px-4 text-center text-sm opacity-70" role="status">
      None are left in your group, so this round uses all.
    </p>
  {/if}

  {#if current}
    {const { character } = $derived(current)}
    {const reason = $derived(REASONS[reasons.get(character.char) ?? 'refresh'])}
    {#key current}
      {#if current.kind === 'recall'}
        <CharacterRecall
          {character}
          {words}
          {reason}
          onAnswer={(isRight) => answer(character, isRight)}
          onNext={next}
        />
      {:else}
        <CharacterChoice
          question={current}
          {words}
          {glosses}
          {reason}
          nextLabel={position + 1 < questions.length ? 'Next' : 'Finish'}
          onAnswer={(isRight) => answer(character, isRight)}
          onNext={next}
        />
      {/if}
    {/key}
  {:else if questions.length}
    <CharacterRoundResult
      count={questions.length}
      {missed}
      characters={trainable ?? []}
      {isLoading}
      {hasFailed}
      onSelect={(character) => (open = character)}
      onStart={start}
    />
  {:else if hasFailed}
    <Notice
      text="The characters could not be loaded."
      action="Try again"
      onAction={start}
    />
  {:else if !isLoading && trainable?.length}
    <Notice
      text="You left out all characters."
      action="Choose characters"
      onAction={() => (isChoosing = true)}
    />
  {:else if !isLoading}
    <Notice
      text="Review some words first. Then you can train their characters here."
      action="Review words"
      onAction={() => goRoute('/review')}
    />
  {/if}
</div>

{#if isChoosing && trainable}
  <CharacterTrainingSheet
    characters={trainable}
    isInRound={!!current}
    onStart={start}
    onClose={() => (isChoosing = false)}
  />
{/if}

{#if open}
  <CharacterSheet
    char={open.char}
    canTrain
    readings={open.readings.map(({ pinyin }) => pinyin)}
    others={open.others}
    onClose={() => (open = null)}
  />
{/if}
