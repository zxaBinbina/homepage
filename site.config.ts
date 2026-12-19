import { isProjectPage, isGazePage, pages, type PageName } from './src/pages'
import { isToolId, toolCatalog } from './src/tools/catalog'
import { isGameId, gameCatalog } from './src/games/catalog'
import { gazeGuide } from './src/gaze/catalog'
import { errorCatalog, isErrorPage } from './src/errors/catalog'
import { isBookPage, bookForPage } from './src/books/catalog'
import { translateEnglish } from './src/i18n/translate'
export const siteContent = {
  title: 'a彬彬a · 在代码与方块之间',
  description:
    '你好，我是 a彬彬a（zxabinbina）。在代码与方块之间，创造一点不一样。探索我的开发项目与 Minecraft 悠哉世界服务器。',
  name: 'a彬彬a · 个人主页',
  url: 'https://zxabinbina.cc.cd/',
  image: 'images/share-cover.png',
  imageAlt: 'a彬彬a · 在代码与方块之间，创造一点不一样',
  imageType: 'image/png',
  imageWidth: 1200,
  imageHeight: 630,
}

const projectPages = {
  sptl: {
    title: 'SPTL · SPlayer 任务栏歌词',
    description:
      '为 SPlayer Next 打造的 KDE Plasma 任务栏歌词小组件：同步歌词、逐字高亮、旋转封面、收藏与播放列表，自动获取最新正式版，支持一键安装和更新。',
  },
  myriad: {
    title: '万象导航 · a彬彬a',
    description:
      '你的上网起点，一页尽万象。自定义快捷方式、分组与小组件，浏览热榜和 RSS；访客数据保存在当前浏览器。',
  },
  bookshelf: {
    title: '我的书架 · a彬彬a',
    description: '分享我读过的网络小说。挑一本慢慢看，支持在线阅读、章节目录与自动保存阅读进度。',
  },
  games: {
    title: '小游戏 · a彬彬a',
    description:
      '不赶时间，来玩一会儿。数字益智、经典消除、棋类对弈与敏捷挑战，支持电脑和手机，无需登录。',
  },
  tools: {
    title: '网页工具 · a彬彬a',
    description:
      '代码格式化、文件转换、二维码、正则测试等本地工具，以及支持密码访问与设备模拟的私人网页浏览器。',
  },
  directory: {
    title: '项目目录 · a彬彬a',
    description:
      '浏览 a彬彬a 的开发项目：YouzaiWorldCore、悠哉世界官网、Gaze 中文与登录修复、RDP Access Auth 和 SPTL 任务栏歌词，查看简介、技术栈与访问入口。',
  },
  rdp: {
    title: 'RDP Access Auth · 远程桌面，先认证再连接',
    description:
      '为 SakuraFrp 远程桌面增加 HTTPS 认证入口，支持固定密码、临时密码、WebAuthn 通行密钥与公网 IPv4 授权。',
  },
  wiki: {
    title: '部署与维护 Wiki · RDP Access Auth',
    description:
      'RDP Access Auth 安装包与浏览器部署向导：RPM / DEB、Cloudflare Tunnel、SakuraFrp 准入、通行密钥与故障排查。',
  },
  downloads: {
    title: '下载发行版 · RDP Access Auth',
    description:
      '从 GitHub Releases 获取 RDP Access Auth 的 RPM、DEB 和其他发行版文件，查看每个版本的说明与校验资产。',
  },
}

const gazeHomeMeta = {
  title: 'Gaze 中文官网 · Linux 面部识别认证',
  description:
    'Gaze 中文文档与中文分支：为 Linux 登录、锁屏、sudo 与桌面管理提供设备端本地面部识别认证，附带中文 PAM 提示与 KRDP 修复。',
}

function gazePageMeta(page: PageName) {
  if (page === 'gaze') return gazeHomeMeta
  const guide = gazeGuide(page.slice(5))
  return {
    title: `${guide?.title ?? '文档'} · Gaze 中文文档`,
    description: guide?.description ?? gazeHomeMeta.description,
  }
}

export function createSiteMeta(
  baseUrl = siteContent.url,
  page: PageName = 'home',
  language: 'zh-CN' | 'en' = 'zh-CN',
) {
  const url = new URL(baseUrl)
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
    throw new Error('SITE_URL 必须是不包含登录信息、查询参数和锚点的 HTTPS 网站地址')
  }
  if (!url.pathname.endsWith('/')) url.pathname += '/'
  const content =
    page === 'home'
      ? siteContent
      : isErrorPage(page)
        ? {
            title: `${errorCatalog[page].code} · ${errorCatalog[page].title} · a彬彬a`,
            description: errorCatalog[page].description,
          }
        : isBookPage(page)
          ? {
              title: `${bookForPage(page).title} · 我的书架 · a彬彬a`,
              description: bookForPage(page).description,
            }
          : isToolId(page)
            ? {
                title: `${toolCatalog[page].name} · 网页工具 · a彬彬a`,
                description: toolCatalog[page].description,
              }
            : isGameId(page)
              ? {
                  title: `${gameCatalog[page].name} · 小游戏 · a彬彬a`,
                  description: gameCatalog[page].description,
                }
              : isGazePage(page)
                ? gazePageMeta(page)
                : projectPages[page]
  const english = language === 'en' && !isGazePage(page)
  const image =
    page === 'sptl'
      ? {
          image: 'images/sptl-share.png',
          imageAlt: 'SPTL · 让歌词留在任务栏',
          imageType: 'image/png',
          imageWidth: 1200,
          imageHeight: 630,
        }
      : isGazePage(page)
        ? {
            image: 'images/gaze-share.png',
            imageAlt: 'Gaze 图标',
            imageType: 'image/png',
            imageWidth: 1200,
            imageHeight: 630,
          }
        : isProjectPage(page)
          ? {
              image: 'images/rdp-access-auth.png',
              imageAlt: 'RDP Access Auth 软件 Logo',
              imageType: 'image/png',
              imageWidth: 512,
              imageHeight: 394,
            }
          : siteContent
  return {
    ...siteContent,
    imageAlt: english
      ? image === siteContent
        ? 'zxabinbina · Between code and blocks, create something different'
        : translateEnglish(image.imageAlt)
      : image.imageAlt,
    imageType: image.imageType,
    imageWidth: image.imageWidth,
    imageHeight: image.imageHeight,
    title: english
      ? page === 'home'
        ? 'zxabinbina · Between Code and Blocks'
        : isBookPage(page)
          ? `${bookForPage(page).title} · Books · zxabinbina`
          : translateEnglish(content.title)
      : content.title,
    robots: isErrorPage(page) ? 'noindex' : 'index, follow, max-image-preview:large',
    description: english
      ? page === 'home'
        ? "Hi, I'm zxabinbina. Between code and blocks, I create something different. Explore my development projects and the Youzai World Minecraft server."
        : isBookPage(page)
          ? content.description
          : translateEnglish(content.description)
      : content.description,
    language: english ? 'en' : 'zh-CN',
    name: english ? 'zxabinbina · Personal Website' : siteContent.name,
    url: page === 'home' ? url.href : new URL(pages[page].slice(1), url).href,
    image: new URL(image.image, url).href,
  }
}

export function createStructuredData(
  baseUrl = siteContent.url,
  page: PageName = 'home',
  language: 'zh-CN' | 'en' = 'zh-CN',
) {
  const home = createSiteMeta(baseUrl, 'home', language)
  const meta = createSiteMeta(baseUrl, page, language)
  const website = {
    '@type': 'WebSite',
    '@id': `${home.url}#website`,
    url: home.url,
    name: home.name,
    inLanguage: home.language,
  }
  const webpage = {
    '@type':
      page === 'directory' || page === 'tools' || page === 'games' || page === 'bookshelf'
        ? 'CollectionPage'
        : 'WebPage',
    '@id': `${meta.url}#webpage`,
    url: meta.url,
    name: meta.title,
    description: meta.description,
    inLanguage: meta.language,
    isPartOf: { '@id': `${home.url}#website` },
    primaryImageOfPage: { '@type': 'ImageObject', url: meta.image },
  }
  // Richer entity types help search engines surface tools, games and books.
  const entity = isToolId(page)
    ? {
        '@type': 'SoftwareApplication',
        name:
          meta.language === 'en'
            ? translateEnglish(toolCatalog[page].name)
            : toolCatalog[page].name,
        url: meta.url,
        description: meta.description,
        applicationCategory: 'WebApplication',
        operatingSystem: 'Any',
        inLanguage: meta.language,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'CNY' },
      }
    : isGameId(page)
      ? {
          '@type': 'VideoGame',
          name:
            meta.language === 'en'
              ? translateEnglish(gameCatalog[page].name)
              : gameCatalog[page].name,
          url: meta.url,
          description: meta.description,
          applicationCategory: 'GameApplication',
          inLanguage: meta.language,
          playMode: 'SinglePlayer',
        }
      : isBookPage(page)
        ? {
            '@type': 'Book',
            name: bookForPage(page).title,
            url: meta.url,
            description: meta.description,
            inLanguage: 'zh-CN',
            author: { '@type': 'Person', name: 'a彬彬a' },
          }
        : null
  return {
    '@context': 'https://schema.org',
    '@graph': entity ? [website, webpage, entity] : [website, webpage],
  }
}

export function serializeStructuredData(data: ReturnType<typeof createStructuredData>) {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}
