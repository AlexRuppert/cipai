/** What to tell the user about something that was thrown. */
export const errorText = (error: unknown) =>
  error instanceof Error ? error.message : 'Unknown error'
