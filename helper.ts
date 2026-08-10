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
*/

import { CharactersService } from '@/server/api/dictionary/characters/characters.service'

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
console.time('addCharacters')

console.log(await CharactersService.getCharacters(['罙-tan4', '嶰-xie4']))
console.timeEnd('addCharacters')
console.log('Done')
