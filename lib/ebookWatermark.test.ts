import { describe, expect, it } from 'vitest'
import { watermarkSvg, watermarkText } from './ebookWatermark'

describe('e-book watermark', () => {
  it('shows the buyer name and phone', () => {
    expect(watermarkText({ name: 'Rahim  Ahmed', phone: '01712-345678', orderId: 'x' })).toBe(
      'Rahim Ahmed · 01712345678',
    )
  })

  it('falls back to the order number when name and phone are missing', () => {
    expect(watermarkText({ orderId: 'abc123' })).toBe('Order abc123')
  })

  it('escapes names so they cannot break the image', () => {
    const svg = watermarkSvg(800, 1000, watermarkText({ name: 'A <b>&"x"', phone: '017' })).toString()
    expect(svg).toContain('A &lt;b&gt;&amp;&quot;x&quot;')
    expect(svg).not.toContain('<b>')
  })
})
