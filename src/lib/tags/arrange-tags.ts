interface Tag {
  id: number
  name: string
}

/** Alphabetical, with the chosen ones first so that they are seen without scrolling. */
export function arrangeTags<T extends Tag>(tags: T[], chosen: number[]): T[] {
  return tags.toSorted(
    (a, b) =>
      Number(chosen.includes(b.id)) - Number(chosen.includes(a.id)) ||
      a.name.localeCompare(b.name, undefined, { numeric: true }),
  )
}

/** Brings the tags of a changed card into the list, in case one was just created. */
export function mergeTags<T extends Tag>(tags: T[], added: T[]): T[] {
  const missing = added.filter(({ id }) => tags.every((tag) => tag.id !== id))
  return missing.length ? [...tags, ...missing] : tags
}
