import answers from '../src/games/handle/answers.json'

const cors = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }

/** The daily idiom index is derived from the UTC+8 day number, so every
 * visitor gets the same answer on the same calendar day without storage. */
export function handleDailyResponse(): Response {
  const day = Math.floor((Date.now() + 8 * 3600000) / 86400000)
  const index = day % answers.length
  const date = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10)
  return new Response(JSON.stringify({ date, index }), { headers: cors })
}
