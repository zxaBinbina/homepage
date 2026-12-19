import type { VisitorInfo } from '../src/types/visitor'

interface VisitorConnection {
  ip?: string | null
  country?: unknown
  region?: unknown
  city?: unknown
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function countryName(value: unknown, language = 'zh-CN'): string {
  const code = text(value).toUpperCase()
  if (!/^[A-Z]{2}$/.test(code) || code === 'XX') return ''
  return new Intl.DisplayNames([language], { type: 'region', fallback: 'none' }).of(code) || ''
}

export function visitorResponse(request: Request, connection: VisitorConnection): Response {
  // A visitor's address must never be reused by a browser or shared edge cache.
  const headers = {
    'Cache-Control': 'private, no-store',
    'CDN-Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  }
  if (request.method !== 'GET')
    return Response.json(
      { error: 'method not allowed' },
      { status: 405, headers: { ...headers, Allow: 'GET' } },
    )

  const ip = text(connection.ip)
  if (!ip) return Response.json({ error: '暂时无法获取访问 IP。' }, { status: 503, headers })

  const location =
    [
      ...new Set(
        [countryName(connection.country), text(connection.region), text(connection.city)].filter(
          Boolean,
        ),
      ),
    ].join(' ') || null
  const locationEn =
    [
      ...new Set(
        [
          countryName(connection.country, 'en'),
          text(connection.region),
          text(connection.city),
        ].filter(Boolean),
      ),
    ].join(' ') || null
  const visitor: VisitorInfo = { ip, location, locationEn }
  return Response.json(visitor, { headers })
}
