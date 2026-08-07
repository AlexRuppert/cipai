import db from '@/server/db/connection'
import { tags } from '@/server/db/schema'

let result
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

const tag: typeof tags.$inferInsert = {
  name: 'example tag1',
}

try {
  result = await db.insert(tags).values(tag).onConflictDoNothing()
} catch (error) {}

//await Bun.write('result.temp.json', JSON.stringify(result, null, 2))
console.log('Done')
