// The frame's URL supplies the parent origin even though its sandbox is opaque.
const channel = 'homepage-' + location.pathname.split('/')[2]
const parentOrigin = location.origin
const arcadeBridge = {
  paused: false,
  fullscreen: false,
  pause: () => {},
  notify(type) {
    parent.postMessage({ channel, type }, parentOrigin)
  },
}

window.addEventListener('error', () => arcadeBridge.notify('error'))
window.addEventListener('message', (event) => {
  if (event.source !== parent || event.origin !== parentOrigin || event.data?.channel !== channel)
    return
  if (event.data.type === 'pause' || event.data.type === 'resume') {
    arcadeBridge.paused = event.data.type === 'pause'
    arcadeBridge.pause(arcadeBridge.paused)
  }
  if (event.data.type === 'fullscreen') arcadeBridge.fullscreen = event.data.active === true
})
window.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || event.defaultPrevented) return
  arcadeBridge.notify('escape')
})
