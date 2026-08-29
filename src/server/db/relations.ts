import { defineRelations } from 'drizzle-orm'
import * as schema from './schema'

export const authRelations = defineRelations(schema, (r) => ({
  user: {
    sessions: r.many.session({ from: r.user.id, to: r.session.userId }),
    accounts: r.many.account({ from: r.user.id, to: r.account.userId }),
    flashcards: r.many.flashcardsTable({
      from: r.user.id,
      to: r.flashcardsTable.userId,
    }),
  },
}))

export const relations = defineRelations(schema, (r) => ({
  charactersTable: {
    charactersToCharacterComponentsTable:
      r.many.charactersToCharacterComponentsTable({
        from: r.charactersTable.id,
        to: r.charactersToCharacterComponentsTable.characterId,
      }),
  },
  charactersToCharacterComponentsTable: {
    characterComponentsTable: r.one.characterComponentsTable({
      from: r.charactersToCharacterComponentsTable.componentId,
      to: r.characterComponentsTable.id,
    }),
  },

  phrasesTable: {
    phrasesToSegmentsTable: r.many.phrasesToSegmentsTable({
      from: r.phrasesTable.id,
      to: r.phrasesToSegmentsTable.phraseId,
    }),
    flashcardsTable: r.many.flashcardsTable({
      from: r.phrasesTable.id,
      to: r.flashcardsTable.phraseId,
    }),
  },
  phrasesToSegmentsTable: {
    phrases: r.one.phrasesTable({
      from: r.phrasesToSegmentsTable.segmentId,
      to: r.phrasesTable.id,
    }),
  },

  flashcardsTable: {
    phrasesTable: r.one.phrasesTable({
      from: r.flashcardsTable.phraseId,
      to: r.phrasesTable.id,
    }),
    user: r.one.user({
      from: r.flashcardsTable.userId,
      to: r.user.id,
    }),
    flashcardDirectionsTable: r.many.flashcardDirectionsTable({
      from: r.flashcardsTable.id,
      to: r.flashcardDirectionsTable.flashcardId,
    }),
    tagsTable: r.many.tagsTable({
      from: r.flashcardsTable.id.through(r.flashcardsToTagsTable.flashcardId),
      to: r.tagsTable.id.through(r.flashcardsToTagsTable.tagId),
    }),
  },

  flashcardDirectionsTable: {
    flashcardsTable: r.one.flashcardsTable({
      from: r.flashcardDirectionsTable.flashcardId,
      to: r.flashcardsTable.id,
    }),
    user: r.one.user({
      from: r.flashcardDirectionsTable.id.through(r.flashcardsTable.userId),
      to: r.user.id.through(r.flashcardsTable.userId),
    }),
  },
}))

export type Relations = typeof relations
