<script setup lang="ts">
import GovBadge from './GovBadge.vue'
import { useVisitorInfo } from '../composables/useVisitorInfo'
withDefaults(defineProps<{ brandLink?: boolean }>(), { brandLink: true })
const { visitor, loading, failed, refresh } = useVisitorInfo()
</script>
<template>
  <footer class="shell footer">
    <component :is="brandLink ? 'a' : 'span'" class="brand" :href="brandLink ? '/' : undefined"
      >a彬彬a<span class="brand-dot">.</span></component
    >
    <div class="footer-info">
      <p class="footer-visitor" aria-live="polite" :aria-busy="loading">
        <template v-if="visitor">
          <span class="footer-visitor-ip">{{ visitor.ip }}</span>
          <span aria-hidden="true"> · </span>
          <span>{{ visitor.location ? `来自 ${visitor.location}` : '归属地未知' }}</span>
        </template>
        <template v-else-if="failed">
          <span>暂时无法获取访问 IP</span>
          <button type="button" class="footer-visitor-retry" @click="refresh">重试</button>
        </template>
        <span v-else>正在获取访问 IP…</span>
      </p>
      <p class="footer-copyright">© {{ new Date().getFullYear() }} zxabinbina · 用代码与热爱构筑</p>
      <a href="https://icp.gov.moe/20264016.html" target="_blank" rel="noopener noreferrer"
        ><GovBadge />萌ICP备20264016号</a
      >
    </div>
  </footer>
</template>
