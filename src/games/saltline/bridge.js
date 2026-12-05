// Runs in an opaque-origin sandbox; the host validates both source window and channel.
;(() => {
  if (parent === window || !document.referrer) return
  const hostOrigin = new URL(document.referrer).origin
  const channel = 'homepage-saltline'
  const send = (type, extra = {}) => parent.postMessage({ channel, type, ...extra }, hostOrigin)
  let ready = false
  let stopped = false
  let fatal = false
  function pause() {
    window.__G?.game?.pause()
    document.exitPointerLock?.()
  }
  function stop() {
    if (stopped) return
    stopped = true
    clearInterval(probe)
    pause()
    window.__G?.audio?.setVolume(0)
    window.__G?.renderer?.setAnimationLoop(null)
    window.__G?.renderer?.dispose()
    window.__G?.renderer?.forceContextLoss()
  }
  const probe = setInterval(() => {
    if (stopped) return
    if (window.__fatal && !fatal) {
      fatal = true
      send('error')
    } else if (!fatal && !ready && (window.__ready || document.querySelector('#boot.done'))) {
      // Readiness must not depend on animation frames: browsers may suspend an
      // iframe's rendering while the host's loading overlay fully covers it.
      ready = true
      const fullscreenLabel = document.querySelector('#fs-t')
      if (fullscreenLabel) fullscreenLabel.textContent = '切换网页全屏'
      const fullscreenRow = document.querySelector('[data-row="fs"]')
      if (fullscreenRow) fullscreenRow.hidden = false
      send('ready')
    }
  }, 200)
  addEventListener('message', (event) => {
    if (event.source !== parent || event.origin !== hostOrigin) return
    if (event.data?.channel !== channel) return
    if (event.data.type === 'pause') pause()
    if (event.data.type === 'stop') stop()
  })
  addEventListener(
    'click',
    (event) => {
      if (!event.target.closest?.('[data-act="fullscreen"]')) return
      event.preventDefault()
      event.stopImmediatePropagation()
      send('toggle-fullscreen')
    },
    true,
  )
  // Escape first releases pointer lock / pauses the game. Once paused, it can exit
  // the site's fullscreen dialog even while keyboard focus is in the child frame.
  addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape') return
      const paused = window.__G?.game?.state === 'paused'
      const panel = document.querySelector('.panel:not([hidden])')
      if (paused && !panel && !document.pointerLockElement) send('exit-fullscreen')
    },
    true,
  )
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause()
  })
  addEventListener('pagehide', stop)
})()
