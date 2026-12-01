import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { MenuImage } from './MenuImage'

it('falls back once for missing and failed menu images', () => {
  const { rerender } = render(<MenuImage key="missing" url=" " alt="메뉴" />)
  expect(screen.getByRole('img', { name: '메뉴' })).toHaveAttribute('src', '/illustrations/latte.svg')
  rerender(<MenuImage key="remote" url="/broken.jpg" alt="메뉴" />)
  fireEvent.error(screen.getByRole('img', { name: '메뉴' }))
  const fallback = screen.getByRole('img', { name: '메뉴' })
  expect(fallback).toHaveAttribute('src', '/illustrations/latte.svg')
  fireEvent.error(fallback)
  expect(screen.getByText('메뉴 사진 없음')).toBeVisible()
})
