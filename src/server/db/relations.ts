import { defineRelations } from 'drizzle-orm'
import * as schema from './schema'

export const authRelations = defineRelations(schema, (r) => ({
  user: {
    sessions: r.many.session({ from: r.user.id, to: r.session.userId }),
    accounts: r.many.account({ from: r.user.id, to: r.account.userId }),
  },
}))

export const relations = defineRelations(schema, (r) => ({
  tags: {},
  characters: {
    characterToCharacterComponents: r.many.characterToCharacterComponents({
      from: r.characters.id,
      to: r.characterToCharacterComponents.characterId,
    }),
  },
  characterToCharacterComponents: {
    characterComponents: r.one.characterComponents({
      from: r.characterToCharacterComponents.componentId,
      to: r.characterComponents.id,
    }),
  },

  phrases: {
    phrasesToSegments: r.many.phrasesToSegments({
      from: r.phrases.id,
      to: r.phrasesToSegments.phraseId,
    }),
  },
  phrasesToSegments: {
    phrases: r.one.phrases({
      from: r.phrasesToSegments.phraseId,
      to: r.phrases.id,
    }),
  },
}))
