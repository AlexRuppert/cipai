/** The system prompt of an action: its response type, then its instructions. */
export const withTypes = (types: string, instructions: string) =>
  `// You are called as an API with following typescript defined json formats: ${types}\n${instructions}`
