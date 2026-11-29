# Tests des migrations de contenu (CNT-32)

Chaque migration de `contentMigrations` (`server/utils/content-migrations.ts`) a
ici son test, nommé d'après son identifiant : `<id>.test.ts`. Un test de
`test/content-migrations.test.ts` vérifie que ce fichier existe.

Le test part d'un exemple de contenu dans l'**ancien** format et vérifie le
résultat dans le **nouveau**, qui doit passer le schéma actuel du bloc :

```ts
import { describe, expect, it } from 'vitest'
import { blockSchemas } from '../../../../packages/shared/shared/content/blocks'
import { contentMigrations } from '../../server/utils/content-migrations'

const migration = contentMigrations.find(({ id }) => id === '2027-01-15-footer-organizer')!

describe(migration.description, () => {
  it('CNT-32 : l’ancien format devient le nouveau, valide', () => {
    const before = { association: 'Horizon Cévennes', text: '' }

    const after = migration.migrate('footer', before)

    expect(after).toEqual({ organizer: 'Horizon Cévennes', text: '' })
    expect(blockSchemas.footer.safeParse(after).success).toBe(true)
  })

  it('CNT-31 : un bloc non concerné est renvoyé tel quel', () => {
    const header = { title: 'Trail de Bessèges' }

    expect(migration.migrate('header', header)).toBe(header)
  })
})
```

L'application à la version publiée, au brouillon et à l'historique, une seule
fois, est testée une fois pour toutes dans `test/content-migrations.test.ts`.
