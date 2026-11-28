import { randomInt } from 'node:crypto'
import { Hash } from '@adonisjs/hash'
import { Scrypt } from '@adonisjs/hash/drivers/scrypt'

// Mots de passe des éditeurs (AUT-04) : hachés avec scrypt, jamais stockés ni
// affichés en clair (sauf le mot de passe temporaire, affiché une fois par la
// commande admin-user). Même bibliothèque et mêmes réglages que nuxt-auth-utils
// (hashPassword, verifyPassword) : les deux formats sont interchangeables.

export const minPasswordLength = 12

const hash = new Hash(new Scrypt({}))

export function assertPasswordStrength(password: string) {
  if (password.length < minPasswordLength) {
    throw new Error(`Le mot de passe doit faire au moins ${minPasswordLength} caractères.`)
  }
}

export async function hashPassword(password: string): Promise<string> {
  assertPasswordStrength(password)
  return hash.make(password)
}

export function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  return hash.verify(passwordHash, password)
}

// Lettres et chiffres sans caractères ambigus (0/O, 1/l/I), faciles à recopier.
const alphabet = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function generateTemporaryPassword(length = 16): string {
  return Array.from({ length }, () => alphabet[randomInt(alphabet.length)]).join('')
}
