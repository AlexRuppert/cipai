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
  static async getSession() {
    return authClient.getSession()
  }

  static async isLoggedIn() {
    const session = await authClient.getSession().catch(() => null)
    return !!session?.data
  }

  static async getUserName() {
    const session = await authClient.getSession()
    return session?.data?.user?.username || null
  }
}
