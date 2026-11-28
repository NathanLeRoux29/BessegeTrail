import type { BlockContent, PublishedContent } from './blocks'
import { races, type RaceSlug } from './site'

export type VisibleRace = BlockContent<'race.trail-40'> & { slug: RaceSlug }

// Épreuves visibles, dans l'ordre fixe d'affichage (ACC-14, ACC-16) : cartes de
// l'accueil et chiffres clés.
export function visibleRaces(content: PublishedContent): VisibleRace[] {
  return races
    .map(race => ({ ...content[`race.${race.slug}`], slug: race.slug }))
    .filter(race => race.visible)
}

// Épreuves visibles qui précèdent et suivent une épreuve (EPR-10), null au bout.
export function adjacentRaces(content: PublishedContent, slug: RaceSlug): { previous: VisibleRace | null, next: VisibleRace | null } {
  const visible = visibleRaces(content)
  const index = visible.findIndex(race => race.slug === slug)
  return { previous: visible[index - 1] ?? null, next: index === -1 ? null : visible[index + 1] ?? null }
}

// Nombre écrit à la française (« 13,5 », « 1 900 »).
export const frenchNumber = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })

export interface RaceFigure {
  label: string
  value: string
}

// Chiffres clés de la page d'une épreuve (EPR-02) ; un chiffre vide n'est pas
// affiché. « Samedi 17 avril, 7 h 30 » devient « Départ samedi 17 avril » / « 7 h 30 »
// et seule la première partie du tarif tient dans la carte (le tarif complet est
// repris dans l'encadré Inscription).
export function raceFigures(race: VisibleRace): RaceFigure[] {
  const figures: RaceFigure[] = []
  if (race.distance !== null) figures.push({ label: 'Distance', value: `${frenchNumber.format(race.distance)} km` })
  if (race.elevationGain !== null) figures.push({ label: 'Dénivelé positif', value: `${frenchNumber.format(race.elevationGain)} m` })
  if (race.start) {
    const [day, time] = race.start.split(', ')
    figures.push(time ? { label: `Départ ${day!.toLowerCase()}`, value: time } : { label: 'Départ', value: race.start })
  }
  if (race.price) figures.push({ label: 'Tarif', value: race.price.split(',')[0]! })
  return figures
}

// Texte réduit aux lettres et chiffres non accentués, séparés par des tirets.
function slugify(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

// Nom du GPX téléchargé (EPR-05) : « trail-de-besseges-40km.gpx ».
export function gpxFileName(eventName: string, race: VisibleRace): string {
  const suffix = race.distance === null ? race.slug : `${slugify(frenchNumber.format(race.distance))}km`
  return `${slugify(eventName)}-${suffix}.gpx`
}
