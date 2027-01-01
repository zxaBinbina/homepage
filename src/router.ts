import { nextTick, watch } from 'vue'
import {
  createRouter,
  createWebHistory,
  isNavigationFailure,
  NavigationFailureType,
  type RouteLocationNormalized,
  type RouteRecordRaw,
} from 'vue-router'
import { beginPageLoading } from './loading/state'
import { isProjectPage, isGazePage, knownPageForPath, pages, type PageName } from './pages'
import { gazeGuides } from './gaze/catalog'
import { isToolId, toolIds, type ToolId } from './tools/catalog'
import { isGameId } from './games/catalog'
import { isErrorPage } from './errors/catalog'
import { isBookPage } from './books/catalog'
import { waitForReaderNavigation } from './books/readingNavigation'
import { createSiteMeta, createStructuredData, serializeStructuredData } from '../site.config'
import { useLanguage, setChineseOnlyPage } from './composables/useLanguage'
import { englishCatalog } from './i18n/translate'
const { language } = useLanguage()

const components = {
  home: () => import('./HomePage.vue'),
  directory: () => import('./ProjectDirectory.vue'),
  bookshelf: () => import('./books/BookShelf.vue'),
  myriad: () => import('./myriad/MyriadPage.vue'),
  tools: () => import('./tools/ToolDirectory.vue'),
  ...(Object.fromEntries(toolIds.map((id) => [id, () => import('./tools/ToolPage.vue')])) as Record<
    ToolId,
    () => Promise<typeof import('./tools/ToolPage.vue')>
  >),
  games: () => import('./games/GameDirectory.vue'),
  twenty48: () => import('./games/GamePage.vue'),
  minesweeper: () => import('./games/GamePage.vue'),
  solitaire: () => import('./games/GamePage.vue'),
  tetris: () => import('./games/GamePage.vue'),
  sudoku: () => import('./games/GamePage.vue'),
  xiangqi: () => import('./games/GamePage.vue'),
  gomoku: () => import('./games/GamePage.vue'),
  snake: () => import('./games/GamePage.vue'),
  popstar: () => import('./games/GamePage.vue'),
  huarongdao: () => import('./games/GamePage.vue'),
  jump: () => import('./games/GamePage.vue'),
  chess: () => import('./games/GamePage.vue'),
  go: () => import('./games/GamePage.vue'),
  doudizhu: () => import('./games/GamePage.vue'),
  junqi: () => import('./games/GamePage.vue'),
  billiards: () => import('./games/GamePage.vue'),
  saltline: () => import('./games/GamePage.vue'),
  'cube-composer': () => import('./games/GamePage.vue'),
  'stolen-sword': () => import('./games/GamePage.vue'),
  'drift-dock': () => import('./games/GamePage.vue'),
  elematter: () => import('./games/GamePage.vue'),
  'monochrome-race': () => import('./games/GamePage.vue'),
  eworm: () => import('./games/GamePage.vue'),
  handle: () => import('./games/GamePage.vue'),
  uno: () => import('./games/GamePage.vue'),
  'fireboy-watergirl-4': () => import('./games/GamePage.vue'),
  rdp: () => import('./rdp/App.vue'),
  wiki: () => import('./rdp/App.vue'),
  downloads: () => import('./rdp/App.vue'),
  gaze: () => import('./gaze/App.vue'),
  sptl: () => import('./sptl/HomePage.vue'),
  ...Object.fromEntries(
    gazeGuides.map((guide) => [`gaze.${guide.id}`, () => import('./gaze/App.vue')]),
  ),
}

function hashTarget(hash: string) {
  try {
    return document.getElementById(decodeURIComponent(hash.slice(1)))
  } catch {
    return null
  }
}

function waitForInitialRender() {
  if (document.documentElement.dataset.siteBoot !== 'pending') return Promise.resolve()
  return new Promise<void>((resolve) => {
    const observer = new MutationObserver(() => {
      if (document.documentElement.dataset.siteBoot === 'pending') return
      observer.disconnect()
      resolve()
    })
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-site-boot'],
    })
  })
}

async function waitForHashTarget(hash: string) {
  for (let frame = 0; frame < 60; frame += 1) {
    const target = hashTarget(hash)
    if (target) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      const current = hashTarget(hash) || target
      // A closing mobile directory changes the target's document position.
      // Let disclosures settle before measuring the anchor offset.
      if (current.closest('main')?.querySelector('.collapse-panel:not(.is-settled)')) continue
      const page = current.closest<HTMLElement>('.rdp-page')
      if (
        !page ||
        (!page.classList.contains('rdp-content-enter-from') &&
          !page.classList.contains('rdp-content-enter-active'))
      )
        return current
      continue
    }
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
  }
  return null
}

function focusContent(element: HTMLElement | null) {
  if (!element) return
  if (!element.hasAttribute('tabindex')) element.tabIndex = -1
  element.focus({ preventScroll: true })
}

async function waitForMain() {
  // An out-in transition can temporarily leave only the outgoing main in the DOM.
  for (let frame = 0; frame < 60; frame += 1) {
    const main = Array.from(document.querySelectorAll('main')).find(
      (element) => !element.closest('.page-swap-leave-active, .rdp-content-leave-active'),
    )
    if (main) return main
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
  }
  return null
}

/** One route table shared by the browser router and the build-time prerender. */
export const routes: RouteRecordRaw[] = [
  ...(Object.keys(pages) as PageName[]).map((name) => ({
    name,
    path: pages[name],
    meta: isToolId(name) ? { tool: name } : {},
    alias: name === 'home' ? ['/index.html'] : [`${pages[name]}/index.html`, `${pages[name]}.html`],
    component: isErrorPage(name)
      ? () => import('./errors/ErrorPage.vue')
      : isBookPage(name)
        ? () => import('./books/BookReader.vue')
        : components[name],
    props: isErrorPage(name)
      ? { error: name }
      : isBookPage(name)
        ? { id: name.slice(5) }
        : isGazePage(name)
          ? { guide: name === 'gaze' ? null : name.slice(5) }
          : isProjectPage(name)
            ? { view: name }
            : isToolId(name) || isGameId(name)
              ? { id: name }
              : undefined,
  })),
  {
    path: '/:pathMatch(.*)*',
    name: 'unknown',
    component: () => import('./errors/ErrorPage.vue'),
    props: { error: 'error404' },
  },
]

export const router = createRouter({
  history: createWebHistory(),
  routes,
  async scrollBehavior(to, from, savedPosition) {
    await waitForInitialRender()
    await nextTick()
    const changedPage = to.name !== from.name
    if (changedPage && from.matched.length) {
      const main = await waitForMain()
      if (router.currentRoute.value.fullPath !== to.fullPath) return false
      focusContent(main)
    }
    if (isBookPage(to.name)) {
      if (savedPosition) {
        await waitForReaderNavigation(to.fullPath)
        if (router.currentRoute.value.fullPath !== to.fullPath) return false
        return { ...savedPosition, behavior: 'instant' }
      }
      // Normal entry restores the local bookmark; in-page links still use standard focus.
      if (!to.hash) return false
    }
    if (savedPosition) return { ...savedPosition, behavior: 'instant' }
    if (to.name === 'games' && !changedPage && to.hash === from.hash) return false
    if (to.name === 'myriad' && to.hash.startsWith('#search?'))
      return changedPage ? { top: 0, behavior: 'instant' } : false
    const target = to.hash ? await waitForHashTarget(to.hash) : null
    if (router.currentRoute.value.fullPath !== to.fullPath) return false
    if (target) {
      focusContent(target)
      const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
      const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0
      return {
        el: target,
        top: padding + margin,
        behavior:
          changedPage || matchMedia('(prefers-reduced-motion: reduce)').matches
            ? 'instant'
            : 'smooth',
      }
    }
    if (changedPage || !to.hash) return { top: 0, left: 0, behavior: 'instant' }
    return false
  },
})

const navigationLoads = new WeakMap<RouteLocationNormalized, ReturnType<typeof beginPageLoading>>()
let pendingNavigation: ReturnType<typeof beginPageLoading> | undefined
router.beforeEach((to, from) => {
  const page = knownPageForPath(to.path)
  if (page && to.path !== pages[page]) {
    return { path: pages[page], query: to.query, hash: to.hash, replace: true }
  }
  if (to.path !== from.path || !from.matched.length) {
    pendingNavigation = beginPageLoading(to.fullPath, true)
    navigationLoads.set(to, pendingNavigation)
  } else {
    // A same-page anchor can also cancel a different route still being downloaded.
    pendingNavigation?.finish()
    pendingNavigation = undefined
  }
})

router.afterEach(async (to, _from, failure) => {
  if (isNavigationFailure(failure, NavigationFailureType.duplicated)) {
    pendingNavigation?.finish()
    pendingNavigation = undefined
    return
  }
  // Let the new view register any nested async content before releasing this task.
  await nextTick()
  const loading = navigationLoads.get(to)
  loading?.finish()
  if (pendingNavigation === loading) pendingNavigation = undefined
})
router.onError((_error, to) => navigationLoads.get(to)?.fail())

function updatePageMeta(to: RouteLocationNormalized) {
  if (!to.name) return
  const page = to.name === 'unknown' ? 'error404' : (to.name as PageName)
  const meta = createSiteMeta(import.meta.env.SITE_URL, page, language.value)
  const project = isProjectPage(page)
  const gaze = isGazePage(page)
  document.title = meta.title
  document.documentElement.lang = meta.language
  const structuredData = document.getElementById('site-structured-data')
  if (structuredData)
    structuredData.textContent = serializeStructuredData(
      createStructuredData(import.meta.env.SITE_URL, page, language.value),
    )
  document.body.classList.toggle('rdp-site', project)
  const values = {
    'meta[name="robots"]': meta.robots,
    'meta[name="description"]': meta.description,
    'meta[property="og:title"]': meta.title,
    'meta[property="og:site_name"]': meta.name,
    'meta[property="og:description"]': meta.description,
    'meta[property="og:locale"]': meta.language === 'en' ? 'en_US' : 'zh_CN',
    'meta[property="og:url"]': meta.url,
    'meta[property="og:image"]': meta.image,
    'meta[property="og:image:secure_url"]': meta.image,
    'meta[property="og:image:alt"]': meta.imageAlt,
    'meta[property="og:image:type"]': meta.imageType,
    'meta[property="og:image:width"]': String(meta.imageWidth),
    'meta[property="og:image:height"]': String(meta.imageHeight),
    'meta[itemprop="name"]': meta.title,
    'meta[itemprop="image"]': meta.image,
  }
  for (const [selector, value] of Object.entries(values)) {
    document.querySelector(selector)?.setAttribute('content', value)
  }
  document.querySelector('link[rel="canonical"]')?.setAttribute('href', meta.url)
  const favicon = document.querySelector('link[rel="icon"]')
  favicon?.setAttribute(
    'href',
    project
      ? '/images/rdp-access-auth.png'
      : gaze
        ? '/images/gaze.svg'
        : page === 'sptl'
          ? '/images/sptl.png'
          : '/favicon.svg',
  )
  favicon?.setAttribute('type', project || page === 'sptl' ? 'image/png' : 'image/svg+xml')
}
router.afterEach((to, _from, failure) => {
  if (!failure) {
    setChineseOnlyPage(isGazePage(to.name))
    updatePageMeta(to)
  }
})
watch([language, englishCatalog], () => updatePageMeta(router.currentRoute.value), {
  flush: 'sync',
})

/** Enhance regular links, including rendered Wiki content, without changing native link gestures. */
export function navigateInternalLink(event: MouseEvent) {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return
  const link =
    event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null
  if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return
  const url = new URL(link.href)
  const page = knownPageForPath(url.pathname)
  if (url.origin !== location.origin || !page) return
  event.preventDefault()
  void router.push(`${pages[page]}${url.search}${url.hash}`).catch(() => {
    // The loading shell reports failures and offers an explicit full-page retry.
  })
}
