// État d'une page dans l'éditeur (EDI-17) : publiée, brouillon enregistré, ou
// saisies non enregistrées, avec l'auteur et la date de la dernière action.

export interface BlockState {
  draft: unknown
  draftAt: string | Date | null
  draftBy: string | null
  publishedAt: string | Date | null
  publishedBy: string | null
}

export interface PageStatus {
  tone: 'ok' | 'info' | 'warn'
  label: string
  detail: string
}

const parisDay = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' })
const parisTime = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: 'numeric', minute: '2-digit', hourCycle: 'h23' })
const parisDate = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'long' })
const parisYear = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', year: 'numeric' })

// « aujourd’hui à 14 h 05 », « hier à 9 h 30 », « le 14 juillet à 12 h 00 »,
// « le 31 décembre 2025 à 11 h 00 » : heure de Paris.
export function formatWhen(value: string | Date, now = new Date()): string {
  const date = new Date(value)
  const [hour, minute] = parisTime.format(date).split(':')
  const time = `${Number(hour)} h ${minute}`
  const day = parisDay.format(date)
  if (day === parisDay.format(now)) return `aujourd’hui à ${time}`
  if (day === parisDay.format(new Date(now.getTime() - 86_400_000))) return `hier à ${time}`
  const year = parisYear.format(date) === parisYear.format(now) ? '' : ` ${parisYear.format(date)}`
  return `le ${parisDate.format(date)}${year} à ${time}`
}

// Action la plus récente parmi les blocs de la page.
function latest(blocks: BlockState[], at: 'draftAt' | 'publishedAt', by: 'draftBy' | 'publishedBy') {
  return blocks
    .filter(block => block[at] && block[by])
    .map(block => ({ at: new Date(block[at]!), by: block[by]! }))
    .sort((a, b) => b.at.getTime() - a.at.getTime())[0]
}

export function pageStatus(blocks: BlockState[], unsaved: boolean, now = new Date()): PageStatus {
  const draft = latest(blocks.filter(block => block.draft !== null), 'draftAt', 'draftBy')
  const published = latest(blocks, 'publishedAt', 'publishedBy')
  const detail = blocks.some(block => block.draft !== null)
    ? (draft ? `Brouillon enregistré par ${draft.by} ${formatWhen(draft.at, now)}` : 'Brouillon enregistré')
    : (published ? `Publié par ${published.by} ${formatWhen(published.at, now)}` : 'Version initiale (contenu de démonstration)')
  if (unsaved) return { tone: 'warn', label: 'Modifications non enregistrées', detail }
  if (blocks.some(block => block.draft !== null)) return { tone: 'info', label: 'Modifications non publiées', detail }
  return { tone: 'ok', label: 'Publié', detail }
}
