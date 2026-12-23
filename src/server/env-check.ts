import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import config from '@/../drizzle.config'
import { checkEnv } from './env'

const { errors, warnings } = checkEnv(process.env)
const databaseDirectory = dirname(resolve(config.dbCredentials.url))
if (!existsSync(databaseDirectory)) {
  errors.push(
    `The database directory ${databaseDirectory} does not exist (see DB).`,
  )
}
for (const warning of warnings) console.warn(`Configuration: ${warning}`)
if (errors.length > 0) {
  for (const error of errors) console.error(`Configuration: ${error}`)
  process.exit(1)
}
