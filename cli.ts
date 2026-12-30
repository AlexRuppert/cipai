#!/usr/bin/env bun

import { Command } from 'commander'

import { CharactersService } from './src/server/api/dictionary/characters/characters.service'
import { PhrasesService } from './src/server/api/dictionary/phrases/phrases.service'
import { FlashcardsService } from './src/server/api/flashcards/flashcards.service'
import {
  advanceSchedules,
  findUserId,
  removeAccount,
  setupAccount,
} from './src/server/admin/management'
import {
  correctEntry,
  deleteEntry,
  describeEntry,
  Refusal,
  type EntryDescription,
} from './src/server/admin/entries'
import { repairUmlautPinyin } from './src/server/admin/repair-pinyin'
import { runMigrations } from './src/server/db/migration'
import {
  FIELDS,
  isSameField,
  type EntryContent,
  type Field,
} from '@/lib/dictionary/entry-content'
import db from '@/server/db/connection'
import { flashcardsTable } from '@/server/db/schema'
import { findOrphans } from '@/server/db/orphans'

const program = new Command()

program
  .name('cipai-cli')
  .description(
    'CLI helpers for dictionary seeding, user maintenance, and flashcard fixes.',
  )
  .version('0.1.0')

async function seedDictionary(update = false) {
  console.log('Loading dictionary seeders...')

  await seedCharacters(update)
  await seedPhrases(update)
}

async function seedCharacters(update = false) {
  const { createAllCharacters, updateAllCharacters } =
    await import('./src/seeding/characters')
  if (!update) {
    console.log(`Seeded ${await createAllCharacters()} characters.`)
    return
  }
  const { characters, removed } = await updateAllCharacters()
  console.log(
    `Updated ${characters} characters and removed ${removed} readings that the dictionary no longer has.`,
  )
}

async function seedPhrases(update = false) {
  const { createAllPhrases, updateAllPhrases } =
    await import('./src/seeding/phrases')
  if (!update) {
    console.log(`Seeded ${await createAllPhrases()} phrases.`)
    return
  }
  const { added, changed, moved, removed, kept } = await updateAllPhrases()
  console.log(
    `Dictionary: ${added} words are new, ${changed} have other contents, ${moved} have another reading, and ${removed} were removed.`,
  )
  if (kept.length)
    console.log(
      `${kept.length} are no longer in it, but stay because something needs them: ${kept.join(', ')}`,
    )
}

async function clearDictionary(force = false) {
  const flashcards = await db.$count(flashcardsTable)
  if (flashcards > 0 && !force) {
    throw new Error(
      `This would also delete all ${flashcards} flashcards of every user. Use --force to do it anyway.`,
    )
  }
  console.log('Clearing dictionary...')

  await Promise.all([
    CharactersService.clearCharacters(),
    PhrasesService.clearPhrases(),
  ])

  console.log('Dictionary cleared.')
}

/** Changes entries in place, so flashcards keep their word. */
function repairPinyin() {
  const { repaired, removed, skipped } = repairUmlautPinyin()
  console.log(`Corrected ü in ${repaired} dictionary rows.`)
  if (removed.length) {
    console.log(
      `Removed, because nothing used them and the correct entry exists: ${removed.join(', ')}`,
    )
  }
  if (skipped.length) {
    console.log(
      `Unchanged, because the correct entry exists too: ${skipped.join(', ')}`,
    )
  }
}

async function listUsers() {
  const users = await db.query.user.findMany({
    columns: { id: true, username: true, createdAt: true },
  })

  console.table(users)
}

async function addUser(username: string, password: string) {
  console.log(`Creating user: ${username}`)
  await setupAccount(username, password)
  console.log(`User created: ${username}`)
}

async function removeUser(id: string) {
  if (!removeAccount(id)) throw new Error(`No user with id ${id}.`)
  console.log(`User removed: ${id}`)
}

/** Read-only: reports rows whose parent row no longer exists. */
function checkDatabase() {
  const violations = findOrphans()
  if (violations.length === 0) {
    console.log('No orphaned rows found.')
    return
  }
  console.table(violations)
  process.exitCode = 1
}

async function fixFlashcards() {
  console.log('Fixing flashcards...')
  await FlashcardsService.fixFlashcards()
  console.log('Flashcard repair complete.')
}

function advanceFlashcards(username: string, days: number) {
  const now = Date.now()
  const schedule = advanceSchedules(findUserId(username), days).map(
    ({ due, ...row }) => ({
      ...row,
      'due in days': Number(((due.getTime() - now) / 86_400_000).toFixed(3)),
    }),
  )
  console.table(schedule)
  const dueCount = schedule.filter(
    (row) => row.isActive && !row.isLocked && row['due in days'] <= 0,
  ).length
  console.log(`${dueCount} of ${schedule.length} directions are due now.`)
}

async function restoreLibrary() {
  const { ensureTestAccount, restoreTestLibrary } =
    await import('./src/seeding/test-library')
  const { HISTORIES } = await import('./src/seeding/test-library-data')
  const { flashcards, tags } = await restoreTestLibrary(
    await ensureTestAccount(),
  )
  for (const [name, { description, words }] of Object.entries(HISTORIES)) {
    console.log(`${name}: ${description}\n  ${words}`)
  }
  console.log(
    `Restored ${flashcards} cards and ${tags} tags of ${process.env.TEST_USERNAME}. Words not listed are new.`,
  )
}

function printEntry(entry: EntryDescription) {
  const notes = [
    `source ${entry.source}`,
    entry.isCorrected && 'corrected',
    entry.isRetired && 'retired',
  ].filter(Boolean)
  console.log(`${entry.charText} ${entry.pinyin}, ${notes.join(', ')}`)
  console.log(
    `Used by ${entry.flashcards} flashcards of all users and ${entry.longerPhrases} longer phrases.`,
  )
}

function describeField(content: EntryContent, field: Field) {
  const { definitions, measureWord, example } = content
  if (field === 'definitions') return `Meanings: ${definitions.join(' / ')}`
  if (field === 'measureWord') return `Measure word: ${measureWord ?? 'none'}`
  return example
    ? `Example: ${example.charText} | ${example.pinyinText} | ${example.translation}`
    : 'Example: none'
}

async function showEntry(charText: string, { pinyin }: { pinyin?: string }) {
  const entry = await describeEntry(charText, pinyin)
  printEntry(entry)
  for (const field of FIELDS) console.log(describeField(entry.content, field))
}

interface CorrectOptions {
  pinyin?: string
  meaning?: string[]
  /** False with --no-measure-word; the example works the same. */
  measureWord?: string | false
  example?: string[] | false
  force?: boolean
}

async function correctDictionaryEntry(
  charText: string,
  { pinyin, meaning, measureWord, example, force = false }: CorrectOptions,
) {
  if (example && example.length !== 3) {
    throw new Refusal(
      '--example needs three texts: the sentence, its pinyin and a translation.',
    )
  }
  const { entry, after } = await correctEntry(
    { charText, pinyin },
    {
      ...(meaning && { definitions: meaning }),
      ...(measureWord !== undefined && { measureWord: measureWord || null }),
      ...(example !== undefined && {
        example: example
          ? {
              charText: example[0],
              pinyinText: example[1],
              translation: example[2],
            }
          : null,
      }),
    },
    force,
  )
  printEntry(entry)
  for (const field of FIELDS) {
    if (isSameField(entry.content, after, field)) {
      console.log(`  ${describeField(after, field)}`)
    } else {
      console.log(`- ${describeField(entry.content, field)}`)
      console.log(`+ ${describeField(after, field)}`)
    }
  }
  console.log(
    force
      ? 'Corrected for all users. Seeding will not overwrite it.'
      : 'Nothing was changed. Use --force to save this for all users.',
  )
}

async function deleteDictionaryEntry(
  charText: string,
  { pinyin, force = false }: { pinyin?: string; force?: boolean },
) {
  const { entry, result } = await deleteEntry({ charText, pinyin }, force)
  printEntry(entry)
  for (const field of FIELDS) console.log(describeField(entry.content, field))
  const effect =
    result === 'removed'
      ? 'removed completely'
      : 'retired: hidden from search, but kept for what uses it'
  console.log(
    force
      ? `The entry was ${effect}.`
      : `Nothing was changed. With --force the entry would be ${effect}.`,
  )
}

async function runDatabaseMigrations(migrationsPath: string) {
  console.log(`Running database migrations from: ${migrationsPath}`)
  await runMigrations(migrationsPath)
  console.log('Database migrations complete.')
}

const seedCommand = program.command('seed')
const UPDATE = [
  '-u, --update',
  'Bring a dictionary that exists to the new edition; cards, lists and what AI added stay',
] as const
seedCommand
  .command('dictionary')
  .description('Seed the character and phrase dictionary')
  .option(...UPDATE)
  .action(async (options) => {
    await seedDictionary(options.update)
  })
seedCommand
  .command('characters')
  .description('Seed the character dictionary')
  .option(...UPDATE)
  .action(async (options) => {
    await seedCharacters(options.update)
  })
seedCommand
  .command('phrases')
  .description('Seed the phrase dictionary')
  .option(...UPDATE)
  .action(async (options) => {
    await seedPhrases(options.update)
  })

const clearCommand = program.command('clear')
clearCommand
  .command('dictionary')
  .description('Clear the character and phrase dictionary')
  .option('-f, --force', 'Also delete all flashcards of all users')
  .action(async (options) => {
    await clearDictionary(options.force)
  })

program
  .command('repair')
  .description('One-off corrections of stored data')
  .command('pinyin')
  .description(
    'Correct words with ü that were stored as "u5"; safe to run again',
  )
  .action(repairPinyin)

const PINYIN_OPTION = [
  '-p, --pinyin <pinyin>',
  'Needed if there are several entries with these Hanzi, such as "hang2" or "háng"',
] as const
const entriesCommand = program
  .command('entries')
  .description('Look at, correct or delete a single dictionary entry')
entriesCommand
  .command('show <hanzi>')
  .description('Show an entry and what uses it')
  .option(...PINYIN_OPTION)
  .action(showEntry)
entriesCommand
  .command('correct <hanzi>')
  .description(
    'Correct any entry for all users. Shows the result, and saves it only with --force',
  )
  .option(...PINYIN_OPTION)
  .option('-m, --meaning <text...>', 'All meanings; they replace the old ones')
  .option('-w, --measure-word <text>', 'The measure word')
  .option('--no-measure-word', 'Remove the measure word')
  .option('-e, --example <text...>', 'Sentence, pinyin and translation')
  .option('--no-example', 'Remove the example')
  .option('-f, --force', 'Save the correction')
  .action(correctDictionaryEntry)
entriesCommand
  .command('delete <hanzi>')
  .description(
    'Delete an AI or custom entry. Says what would happen, and does it only with --force',
  )
  .option(...PINYIN_OPTION)
  .option('-f, --force', 'Delete the entry')
  .action(deleteDictionaryEntry)

const usersCommand = program.command('users')
usersCommand
  .command('list')
  .description('List users')
  .action(async () => {
    await listUsers()
  })

const usersAddCommand = usersCommand
  .command('add')
  .description('Add a user')
  .requiredOption('-u, --username <username>', 'Username for the new user')
  .requiredOption('-p, --password <password>', 'Password for the new user')

usersAddCommand.action(async (options) => {
  await addUser(options.username, options.password)
})

const usersRemoveCommand = usersCommand
  .command('remove')
  .description('Remove a user by id, with their flashcards and tags')
  .requiredOption('-i, --id <id>', 'Id of the user to remove')

usersRemoveCommand.action(async (options) => {
  await removeUser(options.id)
})

const flashcardsCommand = program.command('flashcards')
flashcardsCommand
  .command('fix')
  .description('Repair missing or broken flashcard state')
  .action(async () => {
    await fixFlashcards()
  })

flashcardsCommand
  .command('advance')
  .description(
    'For testing: let days pass for one user. Gives their review history wrong dates for good',
  )
  .requiredOption('-u, --username <username>', 'User whose schedule moves')
  .requiredOption(
    '-d, --days <days>',
    'Days to pass, such as 5 or 0.5; 0 only shows the schedule',
    Number,
  )
  .action((options) => advanceFlashcards(options.username, options.days))

program
  .command('test-library')
  .description('The test account named by TEST_USERNAME, for trying things out')
  .command('restore')
  .description(
    'Replace all cards, tags and settings of the test account by the test library',
  )
  .action(restoreLibrary)

program
  .command('db')
  .command('check')
  .description('Report orphaned rows (read-only)')
  .action(checkDatabase)

program
  .command('migrate')
  .description('Run database migrations')
  .requiredOption(
    '-m, --migrations-path <path>',
    'Path to the database migrations folder',
  )
  .action(async (options) => {
    await runDatabaseMigrations(options.migrationsPath)
  })

program.parseAsync(process.argv).catch((error) => {
  if (error instanceof Refusal) console.error(error.message)
  else console.error('CLI error:', error)
  process.exitCode = 1
})
