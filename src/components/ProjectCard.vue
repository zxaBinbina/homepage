<script setup lang="ts">
import { computed } from 'vue'
import { ArrowRight, ArrowUpRight, Database, ShieldCheck } from 'lucide-vue-next'
import type { Project } from '../content'
import { useLanguage } from '../composables/useLanguage'
import { localizeProject } from '../i18n/projects'

const props = withDefaults(
  defineProps<{
    project: Project
    heading?: 'h2' | 'h3'
    localized?: boolean
  }>(),
  { heading: 'h3', localized: true },
)

const icons = { database: Database, shield: ShieldCheck }
const { language } = useLanguage()
const project = computed(() =>
  localizeProject(props.project, props.localized ? language.value : 'zh-CN'),
)
const youzaiLogo = { file: 'logocircle.webp', width: 800, height: 800 }
const art = computed(
  () => props.project.image ?? (props.project.icon === 'youzai' ? youzaiLogo : undefined),
)
const external = computed(() => !project.value.url.startsWith('/'))
const badgeIcon = computed(() => {
  const icon = props.project.icon
  return icon && icon !== 'youzai' ? icons[icon] : undefined
})
const asset = (name: string) => `/images/${name}`
</script>

<template>
  <a
    :href="project.url"
    :target="external ? '_blank' : undefined"
    rel="noopener noreferrer"
    class="project-card"
    :class="`project-${project.id}`"
    :aria-label="
      props.localized && language === 'en'
        ? `${project.title}, ${project.role}, ${project.link}${external ? ' (opens in a new tab)' : ''}`
        : `${project.title}，${project.role}，${project.link}${external ? '（在新标签页打开）' : ''}`
    "
    :aria-describedby="`project-desc-${project.id}`"
  >
    <div class="project-art" aria-hidden="true">
      <span class="project-number">{{ project.number }}</span>
      <span class="project-role">{{ project.role }}</span>
      <div v-if="project.id === 'core' && art" class="voxel-art">
        <img
          :src="asset(art.file)"
          alt=""
          :width="art.width"
          :height="art.height"
          loading="lazy"
          decoding="async"
        />
      </div>
      <div v-else-if="project.id === 'web' && art" class="browser-art">
        <div><i></i><i></i><i></i><span>mcyzw.top</span></div>
        <img
          :src="asset(art.file)"
          alt=""
          :width="art.width"
          :height="art.height"
          loading="lazy"
          decoding="async"
        />
      </div>
      <div
        v-else
        class="project-logo-art"
        :class="{ 'project-logo-art--large': project.icon === 'youzai' || project.id === 'rdp' }"
      >
        <img
          v-if="art"
          :src="asset(art.file)"
          alt=""
          :width="art.width"
          :height="art.height"
          loading="lazy"
          decoding="async"
        />
        <component v-else-if="badgeIcon" :is="badgeIcon" :size="128" :stroke-width="1.25" />
      </div>
    </div>
    <div class="project-content">
      <component :is="heading">{{ project.title }}</component>
      <span class="project-subtitle">{{ project.subtitle }}</span>
      <p :id="`project-desc-${project.id}`">{{ project.description }}</p>
      <div class="project-bottom">
        <div class="tags">
          <span v-for="tag in project.tags" :key="tag">{{ tag }}</span>
        </div>
        <span class="project-link"
          >{{ project.link }}
          <component :is="external ? ArrowUpRight : ArrowRight" :size="16" aria-hidden="true"
        /></span>
      </div>
    </div>
  </a>
</template>
