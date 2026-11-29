import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { backupStatus, diskIndicator, isSiteOnline, readBackupFile, readDiskSpace, siteIndicator, startLabel, versionLabel } from '../server/utils/dashboard'

// Site public simulé : santé correcte, en erreur, ou trop lent.
let server: Server
let base: string

beforeAll(async () => {
  server = createServer((request, response) => {
    if (request.url === '/ok/api/health') return response.end(JSON.stringify({ status: 'ok', service: 'site', version: '1.0.0' }))
    if (request.url === '/erreur/api/health') {
      response.statusCode = 500
      return response.end('{}')
    }
    if (request.url === '/lent/api/health') return setTimeout(() => response.end(JSON.stringify({ status: 'ok' })), 1500)
    response.end('<html>autre chose</html>')
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(() => {
  server.closeAllConnections()
  server.close()
})

describe('site en ligne', () => {
  it('DSH-02 : vert si l’endpoint de santé du site répond correctement', async () => {
    expect(await isSiteOnline(`${base}/ok/api/health`)).toBe(true)
  })

  it('DSH-02 : rouge si le site répond en erreur ou autre chose que sa santé', async () => {
    expect(await isSiteOnline(`${base}/erreur/api/health`)).toBe(false)
    expect(await isSiteOnline(`${base}/autre/api/health`)).toBe(false)
  })

  it('DSH-02 : rouge si le site ne répond pas dans le délai (5 secondes en production)', async () => {
    expect(await isSiteOnline(`${base}/lent/api/health`, 300)).toBe(false)
  })

  it('DSH-02 : rouge si le site est injoignable ou l’adresse absente', async () => {
    expect(await isSiteOnline('http://127.0.0.1:9/api/health')).toBe(false)
    expect(await isSiteOnline('')).toBe(false)
  })
})

describe('indicateur du site', () => {
  it('DSH-02 : vert « Site en ligne » avec l’heure de la vérification, rouge sinon', () => {
    const now = new Date('2026-11-28T15:00:00+01:00')

    expect(siteIndicator(true, now)).toEqual({ tone: 'ok', label: 'Site en ligne', detail: 'Vérifié aujourd’hui à 15 h 00' })
    expect(siteIndicator(false, now)).toEqual({ tone: 'danger', label: 'Site hors ligne', detail: 'Prévenir le développeur' })
  })
})

describe('dernière sauvegarde', () => {
  it('DSH-03 : le fichier d’état est lu s’il existe', () => {
    const dir = mkdtempSync(join(tmpdir(), 'sauvegarde-'))
    writeFileSync(join(dir, 'backup-status.json'), '{"success":true}')

    expect(readBackupFile(join(dir, 'backup-status.json'))).toBe('{"success":true}')
    expect(readBackupFile(join(dir, 'absent.json'))).toBeNull()
    expect(readBackupFile('')).toBeNull()
  })

  const now = new Date('2026-11-28T15:00:00+01:00')
  const status = (value: object) => JSON.stringify(value)

  it('DSH-03 : une sauvegarde réussie cette nuit est verte, avec sa date', () => {
    expect(backupStatus(status({ date: '2026-11-28T03:00:00+01:00', success: true, lastSuccess: '2026-11-28T03:00:00+01:00' }), now))
      .toEqual({ tone: 'ok', label: 'Sauvegarde réussie', detail: 'aujourd’hui à 3 h 00' })
  })

  it('DSH-03 : rouge avec « Prévenir le développeur » si la dernière réussite date de plus de 48 heures', () => {
    expect(backupStatus(status({ date: '2026-11-28T03:00:00+01:00', success: false, lastSuccess: '2026-11-26T14:59:00+01:00' }), now))
      .toEqual({ tone: 'danger', label: 'Sauvegarde en retard', detail: 'Prévenir le développeur' })
  })

  it('DSH-03 : un échec récent, après une réussite de moins de 48 heures, est signalé sans alerte rouge', () => {
    expect(backupStatus(status({ date: '2026-11-28T03:00:00+01:00', success: false, lastSuccess: '2026-11-27T03:00:00+01:00' }), now))
      .toEqual({ tone: 'warn', label: 'Dernière sauvegarde échouée', detail: 'Dernière réussite hier à 3 h 00' })
  })

  it('DSH-03 : sans fichier d’état (avant la mise en place des sauvegardes), « Aucune sauvegarde »', () => {
    expect(backupStatus(null, now)).toEqual({ tone: 'danger', label: 'Aucune sauvegarde', detail: 'Prévenir le développeur' })
  })

  it('DSH-03 : un fichier d’état illisible, ou sans réussite, est une alerte', () => {
    expect(backupStatus('pas du JSON', now)).toMatchObject({ tone: 'danger', detail: 'Prévenir le développeur' })
    expect(backupStatus(status({ date: '2026-11-28T03:00:00+01:00', success: false, lastSuccess: null }), now)).toMatchObject({ tone: 'danger' })
  })
})

describe('version et départ', () => {
  it('DSH-04 : la version affichée est celle injectée dans l’image', () => {
    expect(versionLabel('1.4.0')).toBe('v1.4.0')
    expect(versionLabel('0.1.0-dev.54')).toBe('v0.1.0-dev.54')
    expect(versionLabel('dev')).toBe('Développement')
  })

  it('DSH-01 : le nombre de jours avant le départ', () => {
    const now = new Date('2026-11-28T15:00:00+01:00')

    expect(startLabel('2027-04-17T07:30', now)).toBe('Départ dans 139 jours')
    expect(startLabel('2026-11-29T20:00', now)).toBe('Départ dans 1 jour')
    expect(startLabel('2026-11-28T20:00', now)).toBe('Départ dans moins d’un jour')
    expect(startLabel('2026-11-01T08:00', now)).toBe('La course a eu lieu')
    expect(startLabel('', now)).toBe('Date de départ à renseigner')
  })
})

describe('espace disque', () => {
  it('DSH-05 : l’espace libre est affiché en pourcentage', () => {
    expect(diskIndicator({ free: 72, total: 100 })).toEqual({ tone: 'ok', label: 'Espace disque', detail: '72 % libre' })
  })

  it('DSH-05 : alerte en dessous de 20 % d’espace libre', () => {
    expect(diskIndicator({ free: 19.6, total: 100 })).toEqual({ tone: 'danger', label: 'Espace disque presque plein', detail: '19 % libre : prévenir le développeur' })
    expect(diskIndicator({ free: 5, total: 100 })).toMatchObject({ tone: 'danger', detail: '5 % libre : prévenir le développeur' })
    expect(diskIndicator({ free: 20, total: 100 }).tone).toBe('ok')
  })

  it('DSH-05 : espace inconnu si le disque ne peut pas être lu', () => {
    expect(diskIndicator(null)).toEqual({ tone: 'warn', label: 'Espace disque', detail: 'Inconnu' })
  })

  it('DSH-05 : l’espace du disque qui porte la base est lu', () => {
    const space = readDiskSpace(tmpdir())

    expect(space!.total).toBeGreaterThan(0)
    expect(space!.free).toBeGreaterThanOrEqual(0)
    expect(readDiskSpace('/dossier/inexistant')).toBeNull()
  })
})
