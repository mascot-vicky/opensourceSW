import type { Cafe, Menu } from '../api/demoApi'
import { distanceMeters, validCoordinates, type Coordinates } from './geo'

export type Sort = 'recent' | 'name' | 'distance'
export type Theme = 'light-only' | 'dark-only' | 'system'
type SeenCafe = { cafe: Cafe; menus: Menu[]; seenAt: number }
type SeenMenu = { menu: Menu; seenAt: number }
export const favoriteLimit = 100
const viewedLimit = 100
const recentLimit = 30
export const defaultSettings: { theme: Theme; sort: Sort; record: boolean } = { theme: 'system', sort: 'recent', record: true }
export type Library = {
  version: 1
  settings: typeof defaultSettings
  favorites: SeenCafe[]
  viewed: SeenCafe[]
  recentCafes: SeenCafe[]
  recentMenus: SeenMenu[]
}

export function emptyLibrary(): Library {
  return { version: 1, settings: defaultSettings, favorites: [], viewed: [], recentCafes: [], recentMenus: [] }
}

export function libraryKey(userId: string, mock: boolean) {
  return `cafe-library:${mock ? 'mock' : 'live'}:${encodeURIComponent(userId)}`
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function cafe(value: unknown): Cafe | undefined {
  if (!record(value)) return
  const { id, name, roadAddress, location, directionsUrl } = value
  if (typeof id !== 'string' || !id || typeof name !== 'string' || typeof roadAddress !== 'string') return
  return { id, name, roadAddress, location: validCoordinates(location) ? { latitude: location.latitude, longitude: location.longitude } : null,
    directionsUrl: typeof directionsUrl === 'string' && /^https?:\/\//i.test(directionsUrl) ? directionsUrl : null }
}

function menu(value: unknown): Menu | undefined {
  if (!record(value)) return
  const { id, cafeId, name, description, imageAlt, imageUrl, isDemo } = value
  const place = cafe(value.cafe)
  if (!place || cafeId !== place.id || typeof id !== 'string' || !id || typeof name !== 'string' ||
    typeof description !== 'string' || typeof imageAlt !== 'string' || typeof isDemo !== 'boolean') return
  return { id, cafeId, name, description, imageAlt, imageUrl: typeof imageUrl === 'string' ? imageUrl : null, isDemo, cafe: place }
}

function list<T>(value: unknown, parse: (row: unknown) => T | undefined, key: (row: T) => string, max: number) {
  if (!Array.isArray(value)) return []
  const rows = new Map<string, T>()
  for (const item of value) {
    const row = parse(item)
    if (row && !rows.has(key(row))) rows.set(key(row), row)
    if (rows.size === max) break
  }
  return [...rows.values()]
}

function seenCafe(value: unknown): SeenCafe | undefined {
  if (!record(value) || typeof value.seenAt !== 'number' || !Number.isFinite(value.seenAt)) return
  const place = cafe(value.cafe)
  if (place) return { cafe: place, seenAt: value.seenAt,
    menus: list(value.menus, menu, row => row.id, recentLimit).filter(row => row.cafeId === place.id) }
}

function seenMenu(value: unknown): SeenMenu | undefined {
  if (!record(value) || typeof value.seenAt !== 'number' || !Number.isFinite(value.seenAt)) return
  const item = menu(value.menu)
  if (item) return { menu: item, seenAt: value.seenAt }
}

export function readLibrary(key: string): Library {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (!record(value) || value.version !== 1) return emptyLibrary()
    const settings = record(value.settings) ? value.settings : {}
    const { theme, sort } = settings
    return {
      version: 1,
      settings: {
        theme: theme === 'light-only' || theme === 'dark-only' ? theme : 'system',
        sort: sort === 'name' || sort === 'distance' ? sort : 'recent',
        record: settings.record !== false,
      },
      favorites: list(value.favorites, seenCafe, row => row.cafe.id, favoriteLimit),
      viewed: list(value.viewed, seenCafe, row => row.cafe.id, viewedLimit),
      recentCafes: list(value.recentCafes, seenCafe, row => row.cafe.id, recentLimit),
      recentMenus: list(value.recentMenus, seenMenu, row => row.menu.id, recentLimit),
    }
  } catch {
    return emptyLibrary()
  }
}

export function persistLibrary(key: string, value: Library) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export function cafeSnapshot(place: Cafe, item: Menu | undefined, previous?: SeenCafe, seenAt = Date.now()): SeenCafe {
  const safe = item && menu(item)
  return { cafe: cafe(place) ?? place, seenAt,
    menus: safe ? [safe, ...(previous?.menus.filter(row => row.id !== safe.id) ?? [])].slice(0, recentLimit) : previous?.menus ?? [] }
}

export function remember(library: Library, place: Cafe, item?: Menu, now = Date.now()): Library {
  if (!library.settings.record) return library
  const previous = library.viewed.find(row => row.cafe.id === place.id)
  const snapshot = cafeSnapshot(place, item, previous, now)
  const safe = item && menu(item)
  const prepend = (rows: SeenCafe[], max: number) => [snapshot, ...rows.filter(row => row.cafe.id !== place.id)].slice(0, max)
  return { ...library,
    viewed: prepend(library.viewed, viewedLimit),
    recentCafes: prepend(library.recentCafes, recentLimit),
    recentMenus: safe ? [{ menu: safe, seenAt: now }, ...library.recentMenus.filter(row => row.menu.id !== safe.id)].slice(0, recentLimit) : library.recentMenus,
  }
}

export function sortCafes(rows: SeenCafe[], query: string, sort: Sort, location: Coordinates | null) {
  const keyword = query.trim().toLocaleLowerCase('ko-KR')
  return rows.filter(row => [row.cafe.name, row.cafe.roadAddress, ...row.menus.map(item => item.name)]
    .some(value => value.toLocaleLowerCase('ko-KR').includes(keyword))).sort((a, b) => {
    if (sort === 'recent' || (sort === 'distance' && !location)) return b.seenAt - a.seenAt
    if (sort === 'distance') {
      const left = distanceMeters(location, a.cafe.location) ?? Infinity
      const right = distanceMeters(location, b.cafe.location) ?? Infinity
      if (left !== right) return left < right ? -1 : 1
    }
    return a.cafe.name.localeCompare(b.cafe.name, 'ko-KR') || a.cafe.id.localeCompare(b.cafe.id)
  })
}
