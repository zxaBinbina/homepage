import { onMounted, onUnmounted, ref, shallowRef } from 'vue'
import type { VisitorInfo } from '../types/visitor'

// Reuse a successful lookup across page changes, without persisting the address.
let cachedVisitor: VisitorInfo | null = null

export function useVisitorInfo() {
  const visitor = shallowRef<VisitorInfo | null>(null)
  const loading = ref(true)
  const failed = ref(false)
  let active = false
  let controller: AbortController | undefined

  async function refresh() {
    if (!active || controller) return
    loading.value = true
    failed.value = false
    const current = new AbortController()
    controller = current
    const timeout = window.setTimeout(() => current.abort(), 8000)
    try {
      const response = await fetch('/api/visitor', {
        signal: current.signal,
        cache: 'no-store',
      })
      if (!response.ok) throw new Error('Visitor lookup failed')
      const data: unknown = await response.json()
      if (
        !data ||
        typeof data !== 'object' ||
        !('ip' in data) ||
        typeof data.ip !== 'string' ||
        !data.ip.trim() ||
        !('location' in data) ||
        (data.location !== null && typeof data.location !== 'string')
      )
        throw new Error('Invalid visitor response')
      if (active && !current.signal.aborted) {
        cachedVisitor = {
          ip: data.ip,
          location: data.location,
          locationEn:
            'locationEn' in data && typeof data.locationEn === 'string' ? data.locationEn : null,
        }
        visitor.value = cachedVisitor
      }
    } catch {
      if (active) failed.value = true
    } finally {
      window.clearTimeout(timeout)
      if (active) loading.value = false
      controller = undefined
    }
  }

  onMounted(() => {
    active = true
    if (cachedVisitor) {
      visitor.value = cachedVisitor
      loading.value = false
    } else void refresh()
  })
  onUnmounted(() => {
    active = false
    controller?.abort()
  })

  return { visitor, loading, failed, refresh }
}
