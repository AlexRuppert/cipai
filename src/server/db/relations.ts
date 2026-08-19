import { defineRelations } from 'drizzle-orm'
import * as schema from './schema'

export const authRelations = defineRelations(schema, (r) => ({
  user: {
    sessions: r.many.session({ from: r.user.id, to: r.session.userId }),
    accounts: r.many.account({ from: r.user.id, to: r.account.userId }),
    flashcards: r.many.flashcards({
      from: r.user.id,
      to: r.flashcards.userId,
    }),
  },
}))

export const relations = defineRelations(schema, (r) => ({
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
    flashcards: r.many.flashcards({
      from: r.phrases.id,
      to: r.flashcards.phraseId,
    }),
  },
  phrasesToSegments: {
    phrases: r.one.phrases({
      from: r.phrasesToSegments.phraseId,
      to: r.phrases.id,
    }),
  },

  flashcards: {
    phrases: r.one.phrases({
      from: r.flashcards.phraseId,
      to: r.phrases.id,
    }),
    user: r.one.user({
      from: r.flashcards.userId,
      to: r.user.id,
    }),
    flashcardDirections: r.many.flashcardDirections({
      from: r.flashcards.id,
      to: r.flashcardDirections.flashcardId,
    }),
    tags: r.many.tags({
      from: r.flashcards.id.through(r.flashcardsToTags.flashcardId),
      to: r.tags.id.through(r.flashcardsToTags.tagId),
    }),
  },

  flashcardDirections: {
    flashcards: r.one.flashcards({
      from: r.flashcardDirections.flashcardId,
      to: r.flashcards.id,
    }),
    fsrsState: r.one.fsrsStates({
      from: r.flashcardDirections.id,
      to: r.fsrsStates.flashcardDirectionId,
    }),
  },

  fsrsState: {
    flashcardDirections: r.one.flashcardDirections({
      from: r.fsrsStates.flashcardDirectionId,
      to: r.flashcardDirections.id,
    }),
  },
}))
