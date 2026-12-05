// Port of John Swana's MIT-licensed F1 Race Monochrome (see /licenses/monochrome-race.txt).
export const raceWidth = 12
export const raceHeight = 20
export const playerY = 16
export const playerCar = ['010', '111', '010', '101']
export const trafficCar = ['101', '010', '111', '010']

type Traffic = { x: number; y: number; speed: number }
export type Race = { x: number; traffic: Traffic[]; score: number; best: number; elapsed: number }

export function newRace(): Race {
  return { x: 4, traffic: [], score: 0, best: 0, elapsed: 0 }
}

export function steer(race: Race, direction: -1 | 1) {
  race.x = Math.min(raceWidth - playerCar[0].length, Math.max(0, race.x + direction))
}

function collides(race: Race, car: Traffic) {
  const offset = Math.floor(car.y) - playerY
  return trafficCar.some((row, y) =>
    [...row].some(
      (pixel, x) => pixel === '1' && playerCar[y + offset]?.[car.x + x - race.x] === '1',
    ),
  )
}

export function stepRace(race: Race, random = Math.random) {
  const pickLane = () => Math.floor(random() * 4) * 3
  if (race.traffic.length < 2) {
    const lead = race.traffic[0]
    if (!lead || lead.y > 6) {
      race.traffic.push({ x: pickLane(), y: -trafficCar.length, speed: 0.1 + random() * 0.15 })
    }
  }
  race.elapsed++
  for (const car of race.traffic) {
    car.y += car.speed
    if (collides(race, car)) return false
    if (car.y >= raceHeight) {
      race.score++
      race.best = Math.max(race.best, race.score)
    }
  }
  race.traffic = race.traffic.filter(({ y }) => y < raceHeight)
  return true
}
