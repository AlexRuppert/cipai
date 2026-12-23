import { auth } from '@/auth'
import db from '@/server/db/connection'
import { user } from '@/server/db/schema'
import { eq } from 'drizzle-orm'

/** Deletes a user and, through cascades, everything that belongs to them. */
export async function removeAccount(id: string): Promise<boolean> {
  const removed = await db
    .delete(user)
    .where(eq(user.id, id))
    .returning({ id: user.id })
  return removed.length > 0
}

export async function setupAccount(username: string, password: string) {
  const email = `${username}@foo.bar`

  await auth.api.signUpEmail({
    body: {
      email, // required
      name: username, // required
      password, // required
      username,
      displayUsername: username,
    },
  })
}
