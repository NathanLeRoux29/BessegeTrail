import { readFileSync, statfsSync } from 'node:fs'
import { countdown } from '../../../../packages/shared/shared/content/countdown'
import { formatWhen } from '../../../../packages/shared/shared/content/status'

// Tableau de bord (spec 07) : état du site, sauvegarde, version, départ.

export interface Indicator {
  tone: 'ok' | 'warn' | 'danger'
  label: string
  detail: string
}

// DSH-02 : le site est en ligne si son endpoint de santé répond { status: 'ok' }
// dans le délai (5 secondes).
export async function isSiteOnline(healthUrl: string, timeoutMs = 5000): Promise<boolean> {
  if (!healthUrl) return false
  try {
    const response = await fetch(healthUrl, { signal: AbortSignal.timeout(timeoutMs), headers: { accept: 'application/json' } })
    if (!response.ok) return false
    const body = await response.json() as { status?: unknown }
    return body.status === 'ok'
  }
  catch {
    return false
  }
}

const twoDays = 48 * 3600 * 1000
const alert: Indicator = { tone: 'danger', label: 'Sauvegarde en retard', detail: 'Prévenir le développeur' }

// DSH-03 : état écrit par la sauvegarde nocturne (DEP-28), fichier JSON
// { date, success, lastSuccess }. Sans réussite depuis plus de 48 heures : rouge.
export function backupStatus(content: string | null, now = new Date()): Indicator {
  if (content === null) return { tone: 'danger', label: 'Aucune sauvegarde', detail: 'Prévenir le développeur' }
  let state: { date?: string, success?: boolean, lastSuccess?: string | null }
  try {
    state = JSON.parse(content)
  }
  catch {
    return alert
  }
  const lastSuccess = state.lastSuccess ? new Date(state.lastSuccess) : null
  if (!lastSuccess || Number.isNaN(lastSuccess.getTime()) || now.getTime() - lastSuccess.getTime() > twoDays) return alert
  if (!state.success) return { tone: 'warn', label: 'Dernière sauvegarde échouée', detail: `Dernière réussite ${formatWhen(lastSuccess, now)}` }
  return { tone: 'ok', label: 'Sauvegarde réussie', detail: formatWhen(state.date ?? lastSuccess, now) }
}

// DSH-04 : version de l'image (semantic-release), « dev » hors image.
export function versionLabel(version: string): string {
  return version === 'dev' ? 'Développement' : `v${version}`
}

// DSH-01 : jours avant le premier départ (date des paramètres, heure de Paris).
export function startLabel(startDate: string, now = new Date()): string {
  if (!startDate) return 'Date de départ à renseigner'
  const remaining = countdown(startDate, now)
  if (!remaining) return 'La course a eu lieu'
  if (remaining.days === 0) return 'Départ dans moins d’un jour'
  return `Départ dans ${remaining.days} ${remaining.days > 1 ? 'jours' : 'jour'}`
}

export function siteIndicator(online: boolean, now = new Date()): Indicator {
  return online
    ? { tone: 'ok', label: 'Site en ligne', detail: `Vérifié ${formatWhen(now, now)}` }
    : { tone: 'danger', label: 'Site hors ligne', detail: 'Prévenir le développeur' }
}

// Fichier d'état des sauvegardes, absent tant qu'aucune n'a tourné.
export function readBackupFile(path: string): string | null {
  if (!path) return null
  try {
    return readFileSync(path, 'utf8')
  }
  catch {
    return null
  }
}

export interface DiskSpace {
  free: number
  total: number
}

// DSH-05 : espace du disque qui porte un dossier (celui de la base).
export function readDiskSpace(dir: string): DiskSpace | null {
  try {
    const { bavail, blocks, bsize } = statfsSync(dir)
    return { free: bavail * bsize, total: blocks * bsize }
  }
  catch {
    return null
  }
}

// Alerte sous 20 % d'espace libre ; pourcentage arrondi à l'inférieur, pour ne
// jamais afficher 20 % sous le seuil.
export function diskIndicator(space: DiskSpace | null): Indicator {
  if (!space || !space.total) return { tone: 'warn', label: 'Espace disque', detail: 'Inconnu' }
  const ratio = space.free / space.total
  const percent = Math.floor(ratio * 100)
  if (ratio < 0.2) return { tone: 'danger', label: 'Espace disque presque plein', detail: `${percent} % libre : prévenir le développeur` }
  return { tone: 'ok', label: 'Espace disque', detail: `${percent} % libre` }
}
