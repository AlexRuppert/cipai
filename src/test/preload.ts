// Runs before any test file is loaded, so before connection.ts opens a database.
process.env.DB = ':memory:'
process.env.BETTER_AUTH_SECRET = 'test-only-secret-test-only-secret'
process.env.BETTER_AUTH_URL = 'http://localhost'
// Bun loads .env, whose settings must not change test results.
delete process.env.DEBUG_TOOLS
// Tests must never call the AI: it costs tokens and answers differently each time.
delete process.env.DEEPSEEK_API_KEY
