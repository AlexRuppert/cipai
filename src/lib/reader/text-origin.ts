/** Who wrote a text of the reader. */
export const TextOrigins = ['user', 'ai'] as const
export type TextOrigin = (typeof TextOrigins)[number]
