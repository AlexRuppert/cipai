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
import { repairUmlautPinyin } from './src/server/admin/repair-pinyin'
import { runMigrations } from './src/server/db/migration'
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

async function seedDictionary() {
  console.log('Loading dictionary seeders...')

  await seedCharacters()
  await seedPhrases()
}

async function seedCharacters(update = false) {
  const { createAllCharacters } = await import('./src/seeding/characters')
  const characters = await createAllCharacters(update)
  console.log(`Seeded dictionary: ${characters.inserted} characters.`)
}

async function seedPhrases(update = false) {
  const { createAllPhrases } = await import('./src/seeding/phrases')
  const phrases = await createAllPhrases(update)
  console.log(`Seeded dictionary: ${phrases.length} phrases.`)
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
  const { repaired, skipped } = repairUmlautPinyin()
  console.log(`Corrected ü in ${repaired} dictionary rows.`)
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

async function runDatabaseMigrations(migrationsPath: string) {
  console.log(`Running database migrations from: ${migrationsPath}`)
  await runMigrations(migrationsPath)
  console.log('Database migrations complete.')
}

const seedCommand = program.command('seed')
seedCommand
  .command('dictionary')
  .description('Seed the character and phrase dictionary')
  .action(async () => {
    await seedDictionary()
  })
seedCommand
  .command('characters')
  .description('Seed the character dictionary')
  .option('-u, --update', 'Force seeding even if data already exists')
  .action(async (options) => {
    await seedCharacters(options.update)
  })
seedCommand
  .command('phrases')
  .description('Seed the phrase dictionary')
  .option('-u, --update', 'Force seeding even if data already exists')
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
  console.error('CLI error:', error)
  process.exitCode = 1
})
