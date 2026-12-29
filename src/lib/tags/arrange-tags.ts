interface Tag {
  id: number
  name: string
}

/** Alphabetical, with numbers by their value. */
export function arrangeTags<T extends Tag>(tags: T[]): T[] {
  return tags.toSorted((a, b) =>
    a.name.localeCompare(b.name, undefined, { numeric: true }),
  )
}

/** The tags whose name contains the text, in any case. */
export function findTags<T extends Tag>(tags: T[], text: string): T[] {
  const wanted = text.toLocaleLowerCase()
  return tags.filter(({ name }) => name.toLocaleLowerCase().includes(wanted))
}

/** Brings the tags of a changed card into the list, in case one was just created. */
export function mergeTags<T extends Tag>(tags: T[], added: T[]): T[] {
  const missing = added.filter(({ id }) => tags.every((tag) => tag.id !== id))
  return missing.length ? [...tags, ...missing] : tags
}

/** Its name as it is shown everywhere, after its emoji. */
export const tagLabel = ({
  name,
  emoji,
}: {
  name: string
  emoji?: string | null
}) => (emoji ? `${emoji} ${name}` : name)
