import { onMounted, onBeforeUnmount, watch } from 'vue'
import { useLanguage } from '../composables/useLanguage'
import { englishCatalog } from './translate'

export function useFrameLanguage() {
  const { language } = useLanguage()
  const frames = new Set<HTMLIFrameElement>()
  let observer: MutationObserver | undefined
  function send(frame: HTMLIFrameElement) {
    frame.contentWindow?.postMessage(
      {
        type: 'site:language',
        language: language.value,
        dictionary: language.value === 'en' ? englishCatalog.value : null,
      },
      '*',
    )
  }
  function loaded(event: Event) {
    send(event.currentTarget as HTMLIFrameElement)
  }
  function scan() {
    for (const frame of frames)
      if (!frame.isConnected) {
        frame.removeEventListener('load', loaded)
        frames.delete(frame)
      }
    for (const frame of document.querySelectorAll<HTMLIFrameElement>(
      'iframe[src^="/game-assets/"],iframe[src^="/tool-assets/xcpdf/"]',
    )) {
      if (frames.has(frame)) continue
      frames.add(frame)
      frame.addEventListener('load', loaded)
      send(frame)
    }
  }
  watch(
    [language, englishCatalog],
    () => {
      for (const frame of frames) send(frame)
    },
    { flush: 'post' },
  )
  onMounted(() => {
    scan()
    observer = new MutationObserver(scan)
    observer.observe(document.body, { subtree: true, childList: true })
  })
  onBeforeUnmount(() => {
    observer?.disconnect()
    for (const frame of frames) frame.removeEventListener('load', loaded)
  })
}
