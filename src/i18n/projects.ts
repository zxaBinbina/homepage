import type { Project } from '../content'
import type { Language } from '../composables/useLanguage'

const english: Record<string, Pick<Project, 'title' | 'subtitle' | 'description'>> = {
  core: {
    title: 'YouzaiWorldCore',
    subtitle: 'More possibilities, one block at a time.',
    description:
      'The core mod for Youzai World. Custom interfaces, teleport anchors, pets and progression turn ideas into experiences you can play.',
  },
  web: {
    title: 'Youzai World Web',
    subtitle: 'A world starts here.',
    description:
      'The Youzai World website brings together server news, live status, downloads and guides to make getting started easier.',
  },
  gaze: {
    title: 'Gaze · Chinese & Login Fixes',
    subtitle: 'Making everyday use a little smoother.',
    description:
      'A Chinese-language fork of Gaze with translated desktop and CLI interfaces, plus a fix for local face scans triggered by KDE remote desktop sessions.',
  },
  rdp: {
    title: 'RDP Access Auth',
    subtitle: 'An extra layer of care for remote access.',
    description:
      'A web authentication gateway for SakuraFrp remote desktop access, combining passkeys and IP authorization for easier, safer connections.',
  },
  myriad: {
    title: 'Myriad',
    subtitle: 'Your everyday shortcuts, all on one page.',
    description:
      'A browser new-tab extension with shortcuts, widgets and multi-engine search, along with trending topics and RSS feeds.',
  },
  sptl: {
    title: 'SPTL · SPlayer Taskbar Lyrics',
    subtitle: 'Keep your lyrics in the taskbar.',
    description:
      'Synchronized SPlayer Next lyrics, album art and playback controls for KDE Plasma, so you can enjoy music with fewer window switches.',
  },
}

export function localizeProject(project: Project, language: Language): Project {
  const copy = english[project.id]
  if (language !== 'en' || !copy) return project
  const roles: Record<string, string> = {
    团队项目: 'Team project',
    个人项目: 'Personal project',
    分支维护: 'Fork maintenance',
  }
  const links: Record<string, string> = {
    探索源码: 'View source',
    访问网站: 'Visit website',
    访问官网: 'Visit website',
    '官网与部署 Wiki': 'Website & deployment wiki',
    源码与安装说明: 'Source & setup guide',
    官网与安装指南: 'Website & setup guide',
  }
  return {
    ...project,
    ...copy,
    role: roles[project.role] ?? project.role,
    link: links[project.link] ?? project.link,
  }
}
