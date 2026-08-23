import { auth } from '@/auth'
export async function setupAccount(username: string, password: string) {
  const email = `${username}@foo.bar`

  const data = await auth.api.signUpEmail({
    body: {
      email, // required
      name: username, // required
      password, // required
      username,
      displayUsername: username,
    },
  })
}
