import { parseArgs } from 'node:util'
import { createUser, disableUser, resetPassword } from '../server/utils/users'

// Gestion des comptes éditeurs (AUT-01, AUT-02), sans page d'inscription.
// En production, dans le conteneur admin :
//   docker compose exec admin node .output/server/cli/admin-user.mjs create --email … --name …
// En local : pnpm admin:user create --email … --name …
// Base : NUXT_DATABASE_PATH (créée par l'admin à son démarrage).

const usage = `Usage :
  admin-user create --email <e-mail> --name <prénom>
  admin-user reset-password --email <e-mail>
  admin-user disable --email <e-mail>`

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { email: { type: 'string' }, name: { type: 'string' } },
  })
  const [command] = positionals
  const path = process.env.NUXT_DATABASE_PATH ?? '.data/bessege.sqlite'
  if (!values.email) throw new Error(usage)

  switch (command) {
    case 'create': {
      const { email, temporaryPassword } = await createUser(path, { email: values.email, name: values.name ?? '' })
      console.info(`Compte créé : ${email}`)
      console.info(`Mot de passe temporaire : ${temporaryPassword}`)
      console.info('À transmettre à l’éditeur, qui le changera à sa première connexion. Il ne sera plus affiché.')
      break
    }
    case 'reset-password': {
      const { email, temporaryPassword } = await resetPassword(path, values.email)
      console.info(`Mot de passe réinitialisé : ${email} (sessions en cours fermées)`)
      console.info(`Mot de passe temporaire : ${temporaryPassword}`)
      break
    }
    case 'disable': {
      const { email } = await disableUser(path, values.email)
      console.info(`Compte désactivé : ${email} (sessions en cours fermées)`)
      break
    }
    default:
      throw new Error(usage)
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
