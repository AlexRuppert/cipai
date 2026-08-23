//result = search('liǎo', 10)
/*
const user: typeof usersTable.$inferInsert = {
  name: 'John',
  age: 30,
  email: 'john@example.com',
}
await db.insert(usersTable).values(user)
console.log('New user created!')
const users = await db.select().from(usersTable)
console.log('Getting all users from the database: ', users)*/
/*
const tag: typeof tags.$inferInsert = {
  name: 'example tag1',
}

try {
  result = await db.insert(tags).values(tag).onConflictDoNothing()
} catch (error) {}

import { createAllCharacters } from '@/seeding/characters'
import { createAllPhrases } from '@/seeding/phrases'
import { createSeedTags } from '@/seeding/tags'
import { CharactersService } from '@/server/api/dictionary/characters/characters.service'
import { PhrasesService } from '@/server/api/dictionary/phrases/phrases.service'
import { setupAccount } from '@/server/admin/management'

import { allEntries } from 'chinese-lexicon'
//import { CharactersService } from '@/server/api/dictionary/characters/characters.service'

//import { createAllCharacters } from '@/seeding/characters'

/*await setupAccount(process.env.TEST_USERNAME!, process.env.TEST_PASSWORD!)*/
//await Bun.write('result.temp.json', JSON.stringify(result, null, 2))

/*import { createCharacter } from '@/lib/dictionary/character'
import { allEntries } from 'chinese-lexicon'
import { unique } from 'radashi'

const all = allEntries

let result = all.filter((entry) => entry.simp.length === 1).map(createCharacter)

let components = result.map((c) => c.components).flat()
console.log(result.length)
console.log(components.length)
console.log(unique(components.map((c) => c.key)).length)
await Bun.write('result.temp.json', JSON.stringify(result, null, 2))*/
//console.log(await createAllCharacters())
/*console.time('addCharacters')
const results = await CharactersService.getCharacters(['tan2'])
console.log(results)
console.log(results.length)
console.timeEnd('addCharacters')*/

import { FlashcardsService } from '@/server/api/flashcards/flashcards.service'
import { createEmptyCard, fsrs, Rating } from 'ts-fsrs'
//createSeedTags(process.env.TEST_USER_ID!)
const scheduler = fsrs()
const card = createEmptyCard()
console.log(card)
const preview = scheduler.repeat(card, new Date())

const result = scheduler.next(card, new Date(), Rating.Again)
console.log(result.card)
/*
console.log('Rating.Again', preview[Rating.Again].card)
console.log('Rating.Hard', preview[Rating.Hard].card)
console.log('Rating.Good', preview[Rating.Good].card)
console.log('Rating.Easy', preview[Rating.Easy].card)



console.log(result.card)
console.log(
  scheduler.get_retrievability(
    result.card,
    new Date(Date.now() + 1000 * 60 * 60 * 24),
    false,
  ),
)
console.log(result.log)
*/
console.time('addPhrases')
//await PhrasesService.clearPhrases()
//await setupAccount(process.env.TEST_USERNAME!, process.env.TEST_PASSWORD!)
//await createAllPhrases()
//await CharactersService.clearCharacters()
//await createAllCharacters()
//console.log(await PhrasesService.searchPhrases('red panda'))
await FlashcardsService.fixFlashcards()
//console.log(await CharactersService.getCharacters(['meng4']))
console.timeEnd('addPhrases')

console.log('Done')
