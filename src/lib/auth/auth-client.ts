import { createAuthClient } from 'better-auth/svelte'

import { usernameClient } from 'better-auth/client/plugins'
const authClient = createAuthClient({
  plugins: [usernameClient()],
  /** The base URL of the server (optional if you're using the same domain) */
})

export class AuthClient {
  static async signIn(username: string, password: string) {
    return authClient.signIn.username({
      username: username,
      password: password,
    })
  }
  static async signOut() {
    return authClient.signOut()
  }
  /** The name of who is signed in, null for nobody, or undefined if the server cannot be reached. */
  static async findUserName(): Promise<string | null | undefined> {
    const session = await authClient.getSession().catch(() => null)
    if (!session || session.error) return undefined
    const { data } = session
    return data ? data.user.username || data.user.name : null
  }

  static async getUserName() {
    const session = await authClient.getSession()
    return session?.data?.user?.username || null
  }
}
