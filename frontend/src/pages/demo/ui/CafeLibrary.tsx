import { useEffect, useRef, useState } from 'react'
import type { Cafe, Menu } from '../api/demoApi'
import { distanceLabel, distanceMeters, type Coordinates } from '../model/geo'
import { defaultSettings, sortCafes, type Library, type Sort, type Theme } from '../model/library'
import { MenuImage } from './MenuImage'

type Tab = 'viewed' | 'favorites' | 'recentMenus' | 'recentCafes' | 'settings'
const tabs: Record<Tab, string> = {
  viewed: '조회한 카페', favorites: '즐겨찾기', recentMenus: '최근 본 메뉴', recentCafes: '최근 본 카페', settings: '사용자 설정',
}
type Props = {
  library: Library
  update: (change: (current: Library) => Library) => void
  location: Coordinates | null
  locate: () => void
  locating: boolean
  locationError: string
  openCafe: (cafe: Cafe, menu?: Menu) => void
  toggleFavorite: (cafe: Cafe, menu?: Menu) => void
  close: () => void
}

const sorts: Record<Sort, string> = { recent: '최근 조회순', name: '이름순', distance: '가까운 순' }
const themes: Record<Theme, string> = { 'light-only': '라이트', 'dark-only': '다크', system: '시스템 설정 따르기' }

export function CafeLibrary({ library, update, location, locate, locating, locationError, openCafe, toggleFavorite, close }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [tab, setTab] = useState<Tab>('viewed')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState(library.settings.sort)
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [confirmation, setConfirmation] = useState<{ label: string; action: (current: Library) => Library }>()
  useEffect(() => { if (dialog.current && !dialog.current.open) dialog.current.showModal() }, [])

  const favoriteIds = new Set(library.favorites.map(row => row.cafe.id))
  const rows = tab === 'recentMenus' || tab === 'settings' ? [] : sortCafes(
    library[tab].filter(row => tab !== 'viewed' || !favoritesOnly || favoriteIds.has(row.cafe.id)),
    tab === 'viewed' ? query : '', tab === 'recentCafes' ? 'recent' : sort, location)
  const open = (cafe: Cafe, menu?: Menu) => {
    dialog.current?.close()
    close()
    openCafe(cafe, menu)
  }
  const settings = (change: Partial<Library['settings']>) => update(current => ({ ...current, settings: { ...current.settings, ...change } }))

  return <dialog ref={dialog} className="cafe-library" aria-labelledby="cafe-library-title" onCancel={close} onClose={close}>
    <header><h2 id="cafe-library-title">내 카페</h2><button type="button" className="text-button" onClick={close}>닫기</button></header>
    <nav aria-label="내 카페 메뉴" className="library-tabs">
      {(Object.keys(tabs) as Tab[]).map(id => <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>{tabs[id]}</button>)}
    </nav>
    {tab === 'settings' ? <section className="library-settings" aria-label="사용자 설정">
      <p>설정과 목록은 이 브라우저의 계정별 저장값이며, 조회 당시의 정보가 표시됩니다.</p>
      <label>화면 테마 <select value={library.settings.theme} onChange={e => settings({ theme: e.target.value as Theme })}>
        {Object.entries(themes).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select></label>
      <label>카페 기본 정렬 <select value={library.settings.sort} onChange={e => {
        const value = e.target.value as Sort
        setSort(value)
        settings({ sort: value })
      }}>{Object.entries(sorts).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
      <label><input type="checkbox" checked={library.settings.record} onChange={e => settings({ record: e.target.checked })} /> 최근 조회 기록 저장</label>
      {!library.settings.record && <p>저장된 기록은 아래에서 삭제할 수 있어요.</p>}
      {([
        ['recentMenus', '최근 본 메뉴'], ['recentCafes', '최근 본 카페'],
        ['favorites', '즐겨찾기'], ['viewed', '조회한 카페'],
      ] as const).map(([key, name]) => <button className="text-button" key={key} type="button"
        onClick={() => setConfirmation({ label: `${name} 전체 삭제`, action: current => ({ ...current, [key]: [] }) })}>{name} 전체 삭제</button>)}
      <button type="button" className="text-button" onClick={() => setConfirmation({
        label: '로컬 설정 초기화', action: current => ({ ...current, settings: defaultSettings }),
      })}>로컬 설정 초기화</button>
    </section> : <>
      {tab === 'viewed' && <div className="library-filters">
        <label>조회한 카페 내 검색 <input type="search" value={query} onChange={e => setQuery(e.target.value)} /></label>
        {query && <button type="button" className="text-button" onClick={() => setQuery('')}>검색어 초기화</button>}
        <label><input type="checkbox" checked={favoritesOnly} onChange={e => setFavoritesOnly(e.target.checked)} /> 즐겨찾기만 보기</label>
      </div>}
      {(tab === 'viewed' || tab === 'favorites') && <div className="library-filters">
        <label>카페 정렬 <select value={sort === 'distance' && !location ? 'recent' : sort} onChange={e => setSort(e.target.value as Sort)}>
          {Object.entries(sorts).map(([id, label]) => <option key={id} value={id} disabled={id === 'distance' && !location}>{label}</option>)}
        </select></label>
        {!location && <button type="button" className="text-button" disabled={locating} onClick={locate}>거리순 정렬을 위한 위치 확인</button>}
        {locationError && <p role="status">{locationError}</p>}
      </div>}
      <p className="library-result" role="status">{tab === 'recentMenus' ? library.recentMenus.length : rows.length}개</p>
      {tab === 'recentMenus' ? <ul className="library-list">
        {library.recentMenus.map(({ menu }) => <li key={menu.id}>
          <button type="button" onClick={() => open(menu.cafe, menu)}><strong>{menu.name}</strong><span>{menu.cafe.name}</span></button>
          <button type="button" className="text-button" onClick={() => update(current => ({ ...current, recentMenus: current.recentMenus.filter(row => row.menu.id !== menu.id) }))} aria-label={`${menu.name} 기록 삭제`}>삭제</button>
        </li>)}
      </ul> : <ul className="library-list">
        {rows.map(({ cafe, menus }) => <li key={cafe.id}>
          <button type="button" onClick={() => open(cafe, menus[0])}>
            {menus[0] && <span className="library-thumbnail"><MenuImage key={menus[0].imageUrl} url={menus[0].imageUrl} alt="" /></span>}
            <strong>{cafe.name}</strong><span>{cafe.roadAddress}</span>
            {menus.length > 0 && <span>조회한 메뉴 · {menus.map(menu => menu.name).join(', ')}</span>}
            {location && <span>{distanceLabel(distanceMeters(location, cafe.location))}</span>}
          </button>
          <button type="button" className="text-button" aria-label={`${cafe.name} 즐겨찾기`} aria-pressed={favoriteIds.has(cafe.id)}
            onClick={() => toggleFavorite(cafe, menus[0])}>{favoriteIds.has(cafe.id) ? '저장됨' : '저장'}</button>
          {tab === 'recentCafes' && <button type="button" className="text-button" aria-label={`${cafe.name} 기록 삭제`}
            onClick={() => update(current => ({ ...current, recentCafes: current.recentCafes.filter(row => row.cafe.id !== cafe.id) }))}>삭제</button>}
        </li>)}
      </ul>}
      {(tab === 'recentMenus' ? !library.recentMenus.length : !rows.length) && <p>{query && tab === 'viewed' ? '검색 결과가 없어요.' : `${tabs[tab]} 목록이 비어 있어요.`}</p>}
    </>}
    {confirmation && <section className="library-confirm" aria-label="변경 확인">
      <strong>{confirmation.label}을 진행할까요?</strong>
      <button type="button" className="text-button" onClick={() => { update(confirmation.action); setConfirmation(undefined) }}>확인</button>
      <button type="button" className="text-button" onClick={() => setConfirmation(undefined)}>취소</button>
    </section>}
  </dialog>
}
