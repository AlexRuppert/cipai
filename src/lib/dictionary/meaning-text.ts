/** "(Tw) see 万头攒动" without the start, and "(used in names)" without the brackets. */
const withoutLabels = (text: string) =>
  text.replace(/^(\([^)]*\)\s*)+(?=\S)/, '').replace(/^\((.*)\)$/, '$1')

/** Such notes come from the dictionary and mostly name another entry. */
const NOTES = [
  /^CL:/,
  /^(two-character )?surname [A-Z]|^\S+ \(surname\)$/,
  /^([\w-]+ ){0,3}pr\. /,
  /^([\w-]+ ){0,3}variant of |^erhua form of /i,
  /^(also |now |often |sometimes )?written (as )?\p{Script=Han}/u,
  /^abbr\. (for|of) /,
  // but not "see you tomorrow" or "the same as"
  /^(see|same as) .*[[\p{Script=Han}]/u,
  /^Kangxi radical \d|^("[^"]+"( or "[^"]+")* )?(radical|component) in Chinese char/,
  /^used in (\S*\p{Script=Han}|(the )?(place|given|old) names|names|translit)/u,
]

/** Whether a text says something about the word, but not what it means. */
export function isNote(text: string): boolean {
  const content = withoutLabels(text)
  return NOTES.some((note) => note.test(content))
}

/** Whether nobody uses the word in this meaning today. */
export const isOutdated = (text: string): boolean =>
  /\((old|archaic)\)|^(old|archaic|ancient) variant of /.test(text)

/** "to leave" and "to part (from)" for "to leave; to part (from)". */
export const translationsOf = (text: string): string[] =>
  text.split(/;\s*(?![^()]*\))/)
