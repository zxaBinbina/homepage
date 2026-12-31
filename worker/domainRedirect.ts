export default {
  fetch(request: Request): Response {
    const url = new URL(request.url)
    url.protocol = 'https:'
    url.hostname = 'zxabinbina.top'
    url.port = ''

    const navigation =
      request.method === 'GET' &&
      (request.headers.get('Sec-Fetch-Mode') === 'navigate' ||
        (!request.headers.has('Sec-Fetch-Mode') &&
          request.headers.get('Accept')?.includes('text/html')))

    if (navigation) {
      url.search += (url.search ? '&' : '?') + '_site_moved=1'
    }

    return new Response(null, {
      status: navigation ? 302 : 308,
      headers: {
        Location: url.href,
        'Cache-Control': navigation ? 'no-store' : 'public, max-age=3600',
        Vary: 'Sec-Fetch-Mode, Accept',
      },
    })
  },
}
