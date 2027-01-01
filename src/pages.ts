import { toolCatalog, toolIds, type ToolId } from './tools/catalog'
/** One route table for Vue page selection and generated sharing documents. */
import { gazeGuides, gazeGuidePath } from './gaze/catalog'
import { errorPaths } from './errors/catalog'
import { books, bookPage, bookPath, type BookPageName } from './books/catalog'

const bookPages = Object.fromEntries(
  books.map((book) => [bookPage(book), bookPath(book)]),
) as Record<BookPageName, string>

const gazeGuidePages = Object.fromEntries(
  gazeGuides.map((guide) => [`gaze.${guide.id}`, gazeGuidePath(guide.id)]),
)

const toolPages = Object.fromEntries(toolIds.map((id) => [id, toolCatalog[id].path])) as {
  [Id in ToolId]: `/tools/${Id}`
}

const staticPages = {
  home: '/',
  directory: '/project',
  tools: '/tool',
  games: '/game',
  bookshelf: '/book',
  myriad: '/myriad',
  twenty48: '/games/2048',
  minesweeper: '/games/minesweeper',
  solitaire: '/games/solitaire',
  tetris: '/games/tetris',
  sudoku: '/games/sudoku',
  xiangqi: '/games/xiangqi',
  gomoku: '/games/gomoku',
  snake: '/games/snake',
  popstar: '/games/popstar',
  huarongdao: '/games/huarongdao',
  jump: '/games/jump',
  chess: '/games/chess',
  go: '/games/go',
  doudizhu: '/games/doudizhu',
  junqi: '/games/junqi',
  billiards: '/games/billiards',
  saltline: '/games/saltline',
  'cube-composer': '/games/cube-composer',
  'stolen-sword': '/games/stolen-sword',
  'drift-dock': '/games/drift-dock',
  elematter: '/games/elematter',
  'monochrome-race': '/games/monochrome-race',
  eworm: '/games/eworm',
  handle: '/games/handle',
  uno: '/games/uno',
  'fireboy-watergirl-4': '/games/fireboy-watergirl-4',
  ...toolPages,
  rdp: '/projects/rdp-access-auth',
  wiki: '/projects/rdp-access-auth/wiki',
  downloads: '/projects/rdp-access-auth/downloads',
  gaze: '/projects/gaze',
  sptl: '/projects/SPTL',
  ...errorPaths,
  ...gazeGuidePages,
} as const
export const pages: typeof staticPages & Record<BookPageName, string> = {
  ...staticPages,
  ...bookPages,
}
export type PageName = keyof typeof pages
export function isProjectPage(page: unknown) {
  return page === 'rdp' || page === 'wiki' || page === 'downloads'
}
export function isGazePage(page: unknown): page is PageName {
  return typeof page === 'string' && (page === 'gaze' || page.startsWith('gaze.'))
}
export function knownPageForPath(path: string): PageName | undefined {
  const normalized =
    path
      .replace(/\/index\.html$/, '')
      .replace(/\.html$/, '')
      .replace(/\/+$/, '') || '/'
  return (Object.keys(pages) as PageName[]).find((name) => pages[name] === normalized)
}
export function pageFile(page: PageName): string {
  return page === 'home' ? 'index.html' : `${pages[page].slice(1)}.html`
}
export function pageForPath(path: string): PageName {
  return knownPageForPath(path) ?? 'error404'
}
