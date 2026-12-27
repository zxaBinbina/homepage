<script setup lang="ts">
import GovBadge from './GovBadge.vue'
import FooterPond from './FooterPond.vue'
import { useVisitorInfo } from '../composables/useVisitorInfo'
import { useLanguage } from '../composables/useLanguage'
const { language, t } = useLanguage()
withDefaults(defineProps<{ brandLink?: boolean }>(), { brandLink: true })
const { visitor, loading, failed, refresh } = useVisitorInfo()
</script>
<template>
  <footer class="site-footer" :lang="language">
    <FooterPond />
    <div class="shell footer">
      <component :is="brandLink ? 'a' : 'span'" class="brand" :href="brandLink ? '/' : undefined"
        >{{ t('a彬彬a', 'zxabinbina') }}<span class="brand-dot">.</span></component
      >
      <div class="footer-info">
        <p class="footer-visitor" aria-live="polite" :aria-busy="loading">
          <template v-if="visitor">
            <span class="footer-visitor-ip">{{ visitor.ip }}</span>
            <span aria-hidden="true"> · </span>
            <span>{{
              visitor.location
                ? t(`来自 ${visitor.location}`, `From ${visitor.locationEn || visitor.location}`)
                : t('归属地未知', 'Location unknown')
            }}</span>
          </template>
          <template v-else-if="failed">
            <span>{{ t('暂时无法获取访问 IP', 'Unable to get your IP address') }}</span>
            <button type="button" class="footer-visitor-retry" @click="refresh">
              {{ t('重试', 'Retry') }}
            </button>
          </template>
          <span v-else>{{ t('正在获取访问 IP…', 'Getting your IP address…') }}</span>
        </p>
        <p class="footer-copyright">
          © {{ new Date().getFullYear() }} zxabinbina ·
          {{ t('用代码与热爱构筑', 'Built with code and love') }}
        </p>
        <a href="https://icp.gov.moe/20264016.html" target="_blank" rel="noopener noreferrer"
          ><GovBadge /><span lang="zh-CN">萌ICP备20264016号</span></a
        >
      </div>
    </div>
  </footer>
</template>
