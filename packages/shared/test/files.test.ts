import { describe, expect, it } from 'vitest'
import { formatFileSize } from '../shared/content/files'

describe('formatFileSize', () => {
  it('INF-09 : la taille d’un fichier en Mo, à la française', () => {
    expect(formatFileSize(2_400_000)).toBe('2,4 Mo')
    expect(formatFileSize(1_000_000)).toBe('1 Mo')
  })

  it('INF-09 : un petit fichier s’affiche en Ko, jamais « 0 »', () => {
    expect(formatFileSize(1333)).toBe('1 Ko')
    expect(formatFileSize(120)).toBe('1 Ko')
    expect(formatFileSize(845_000)).toBe('845 Ko')
  })
})
