// Clean the redirect marker before Vue Router reads the initial URL.
const url = new URL(location.href)
const moveParameter = /(?:^|&)_site_moved=1$/
export const moved = moveParameter.test(url.search.slice(1))
if (moved) {
  url.search = url.search.slice(1).replace(moveParameter, '')
  history.replaceState(history.state, '', url)
}
