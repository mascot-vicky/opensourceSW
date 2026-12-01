import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Cafe, Menu } from '../api/demoApi'
import { distanceLabel, distanceMeters, validCoordinates, withinMap } from './geo'
import { cafeSnapshot, emptyLibrary, libraryKey, persistLibrary, readLibrary, remember, sortCafes } from './library'

const place: Cafe = { id: 'one', name: '테스트 카페', roadAddress: '수원 행궁로', location: { latitude: 37.28, longitude: 127.01 }, directionsUrl: null }
const item: Menu = { id: 'menu-one', cafeId: 'one', name: 'Cold Brew', description: '', imageUrl: null, imageAlt: '', isDemo: false, cafe: place }

describe('account library', () => {
  beforeEach(() => localStorage.clear())

  it('keeps live, Mock and separate account records isolated', () => {
    const key = libraryKey('member', false)
    expect(persistLibrary(key, remember(emptyLibrary(), place, item, 10))).toBe(true)
    expect(readLibrary(key).recentMenus[0].menu.id).toBe(item.id)
    expect(readLibrary(libraryKey('member', true)).recentMenus).toEqual([])
    expect(readLibrary(libraryKey('other', false)).recentMenus).toEqual([])
  })

  it('handles invalid JSON, unsupported versions, and unavailable storage', () => {
    const key = libraryKey('member', false)
    localStorage.setItem(key, '{')
    expect(readLibrary(key)).toEqual(emptyLibrary())
    localStorage.setItem(key, JSON.stringify({ version: 99, favorites: [cafeSnapshot(place, item)] }))
    expect(readLibrary(key)).toEqual(emptyLibrary())
    localStorage.setItem(key, JSON.stringify({ version: 1, viewed: [null, cafeSnapshot(place, item), cafeSnapshot(place, item)] }))
    expect(readLibrary(key).viewed).toHaveLength(1)
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('quota', 'QuotaExceededError') })
    const read = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new DOMException('denied', 'SecurityError') })
    try {
      expect(readLibrary(key)).toEqual(emptyLibrary())
      expect(persistLibrary(key, emptyLibrary())).toBe(false)
    } finally {
      read.mockRestore()
      write.mockRestore()
    }
  })

  it('deduplicates cafe and menu IDs, caps history and honors the recording setting', () => {
    let value = emptyLibrary()
    for (let index = 0; index < 36; index++) value = remember(value, place, { ...item, id: `menu-${index}` }, index)
    value = remember(value, place, { ...item, id: 'menu-34' }, 40)
    expect(value.viewed).toHaveLength(1)
    expect(value.viewed[0].menus).toHaveLength(30)
    expect(value.recentCafes).toHaveLength(1)
    expect(value.recentMenus).toHaveLength(30)
    expect(value.recentMenus[0]).toMatchObject({ menu: { id: 'menu-34' }, seenAt: 40 })
    const paused = { ...value, settings: { ...value.settings, record: false } }
    expect(remember(paused, place, item, 50)).toBe(paused)
  })

  it('searches known cafe, address and menu names and sorts unknown distances last', () => {
    const distant = { ...place, id: 'two', location: { latitude: 38, longitude: 127 } }
    const unknown = { ...place, id: 'three', location: null }
    const rows = [cafeSnapshot(unknown, undefined, undefined, 3), cafeSnapshot(distant, undefined, undefined, 2), cafeSnapshot(place, item, undefined, 1)]
    expect(sortCafes(rows, ' cold BREW ', 'recent', null).map(row => row.cafe.id)).toEqual(['one'])
    expect(sortCafes(rows, '행궁로', 'distance', place.location).map(row => row.cafe.id)).toEqual(['one', 'two', 'three'])
    expect(sortCafes(rows, '', 'distance', null).map(row => row.cafe.id)).toEqual(['three', 'two', 'one'])
  })

  it('handles invalid and outside coordinates and computes straight-line distance', () => {
    expect(validCoordinates({ latitude: NaN, longitude: 0 })).toBe(false)
    expect(withinMap(place.location, [[37.277, 127.002], [37.298, 127.026]])).toBe(true)
    expect(withinMap({ latitude: 37.27, longitude: 127.01 }, [[37.277, 127.002], [37.298, 127.026]])).toBe(false)
    expect(distanceMeters(place.location, place.location)).toBe(0)
    expect(distanceMeters(place.location, null)).toBeNull()
    expect(distanceLabel(distanceMeters({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 1 }))).toBe('직선거리 111.2km')
  })
})
