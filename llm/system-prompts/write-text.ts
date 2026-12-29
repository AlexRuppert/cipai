import type { Help } from './text-help'

// Types to use (Typescript)
export interface Result extends Help {
  title: string; // ZH, max 10 characters
  text: string; // ZH, paragraphs separated by \n
}
