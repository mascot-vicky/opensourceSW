import type { Cafe } from '../api/demoApi'

export type Coordinates = NonNullable<Cafe['location']>

export function validCoordinates(value: unknown): value is Coordinates {
  if (!value || typeof value !== 'object' || !('latitude' in value) || !('longitude' in value)) return false
  const { latitude, longitude } = value
  return typeof latitude === 'number' && Math.abs(latitude) <= 90 &&
    typeof longitude === 'number' && Math.abs(longitude) <= 180
}

export function distanceMeters(from: Coordinates | null, to: Coordinates | null) {
  if (!validCoordinates(from) || !validCoordinates(to)) return null
  const rad = Math.PI / 180
  const a = Math.sin((to.latitude - from.latitude) * rad / 2) ** 2 +
    Math.cos(from.latitude * rad) * Math.cos(to.latitude * rad) *
    Math.sin((to.longitude - from.longitude) * rad / 2) ** 2
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, a)))
}

export function distanceLabel(meters: number | null) {
  if (meters === null) return ''
  return meters < 1000 ? `직선거리 ${Math.floor(meters)}m` : `직선거리 ${(meters / 1000).toFixed(1)}km`
}

export function withinMap(value: unknown, [[south, west], [north, east]]: [[number, number], [number, number]]) {
  return validCoordinates(value) && value.latitude >= south && value.latitude <= north &&
    value.longitude >= west && value.longitude <= east
}
