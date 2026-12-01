import { useState } from 'react'

export function MenuImage({ url, alt }: { url: string | null; alt: string }) {
  const [failed, setFailed] = useState(false)
  if (!url?.trim() || failed) return <><img src="/illustrations/latte.svg" alt={alt} />
    <span className="menu-image-placeholder">메뉴 사진 없음</span></>
  return <img src={url} alt={alt} onError={() => setFailed(true)} />
}
