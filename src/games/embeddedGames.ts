export const embeddedGames = {
  'stolen-sword': {
    original: 'Ian Chiao · Stolen Sword',
    repository: 'https://github.com/chiaogu/stolen-sword',
    extraLicense: '/licenses/zzfx.txt',
    canPause: true,
  },
  'drift-dock': {
    original: 'John Yucel · Drift Dock',
    repository: 'https://github.com/jyucel/drift-dock',
    extraLicense: undefined,
    canPause: false,
  },
  elematter: {
    original: 'Jack Rugile · Elematter',
    repository: 'https://github.com/jackrugile/elematter-js13k',
    extraLicense: '/licenses/jsfxr-apache-2.0.txt',
    canPause: true,
  },
  'fireboy-watergirl-4': {
    original: 'Fireboy and Watergirl 4: The Crystal Temple',
    canPause: true,
  },
}

export type EmbeddedGameId = keyof typeof embeddedGames
export function isEmbeddedGameId(id: string): id is EmbeddedGameId {
  return Object.hasOwn(embeddedGames, id)
}
