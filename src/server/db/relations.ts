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
    components: r.many.characterComponents({
      from: r.characters.id.through(
        r.characterToCharacterComponents.characterId,
      ),
      to: r.characterComponents.id.through(
        r.characterToCharacterComponents.componentId,
      ),
    }),
  },
  phrases: {
    segments: r.many.phrases({
      from: r.phrases.id.through(r.phrasesToSegments.phraseId),
      to: r.phrases.id.through(r.phrasesToSegments.segmentId),
    }),
  },
}))
