import { describe, expect, it } from 'vitest'
import { formatWhen, pageStatus, type BlockState } from '../shared/content/status'

const now = new Date('2026-11-28T15:00:00+01:00')
const published: BlockState = { draft: null, draftAt: null, draftBy: null, publishedAt: '2026-11-20T09:30:00+01:00', publishedBy: 'Claire' }
const initial: BlockState = { draft: null, draftAt: null, draftBy: null, publishedAt: null, publishedBy: null }

describe('état d’une page dans l’éditeur', () => {
  it('EDI-17 : une page sans brouillon est « Publié », avec l’auteur et la date de la publication', () => {
    expect(pageStatus([initial, published], false, now)).toEqual({ tone: 'ok', label: 'Publié', detail: 'Publié par Claire le 20 novembre à 9 h 30' })
  })

  it('EDI-17 : le contenu de démonstration n’a pas encore été publié par un éditeur', () => {
    expect(pageStatus([initial], false, now)).toEqual({ tone: 'ok', label: 'Publié', detail: 'Version initiale (contenu de démonstration)' })
  })

  it('EDI-17 : un brouillon enregistré donne « Modifications non publiées », avec son auteur et sa date', () => {
    const draft: BlockState = { ...published, draft: { title: 'x' }, draftAt: '2026-11-28T14:05:00+01:00', draftBy: 'Alex' }

    expect(pageStatus([published, draft], false, now)).toEqual({ tone: 'info', label: 'Modifications non publiées', detail: 'Brouillon enregistré par Alex aujourd’hui à 14 h 05' })
  })

  it('EDI-17 : le brouillon le plus récent de la page donne l’auteur et la date', () => {
    const older: BlockState = { ...published, draft: {}, draftAt: '2026-11-27T10:00:00+01:00', draftBy: 'Claire' }
    const newer: BlockState = { ...published, draft: {}, draftAt: '2026-11-27T18:45:00+01:00', draftBy: 'Alex' }

    expect(pageStatus([newer, older], false, now).detail).toBe('Brouillon enregistré par Alex hier à 18 h 45')
  })

  it('EDI-21 : des saisies non enregistrées sont signalées en premier', () => {
    expect(pageStatus([published], true, now)).toMatchObject({ tone: 'warn', label: 'Modifications non enregistrées' })
  })
})

describe('date d’une action', () => {
  it('aujourd’hui, hier, puis la date (et l’année si elle diffère), heure de Paris', () => {
    expect(formatWhen('2026-11-28T08:00:00Z', now)).toBe('aujourd’hui à 9 h 00')
    expect(formatWhen('2026-11-27T23:30:00Z', now)).toBe('aujourd’hui à 0 h 30')
    expect(formatWhen('2026-11-27T12:00:00Z', now)).toBe('hier à 13 h 00')
    expect(formatWhen('2026-07-14T10:00:00Z', now)).toBe('le 14 juillet à 12 h 00')
    expect(formatWhen('2025-12-31T10:00:00Z', now)).toBe('le 31 décembre 2025 à 11 h 00')
  })
})
