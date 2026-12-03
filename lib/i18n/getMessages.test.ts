import { describe, expect, it } from 'vitest'
import { getMessages } from '@/lib/i18n/getMessages'
import bn from '@/lib/i18n/messages/bn'
import en from '@/lib/i18n/messages/en'

function leafPaths(value: unknown, prefix = ''): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) =>
      leafPaths(item, `${prefix}[${index}]`),
    )
  }
  if (value && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>).flatMap(
      ([key, child]) => leafPaths(child, prefix ? `${prefix}.${key}` : key),
    )
  }
  return [prefix]
}

// Keys a locale may leave out because its layout has nothing to put there.
const OPTIONAL_KEYS = new Set(['hero.english'])

describe('getMessages', () => {
  it('returns Bangla and English catalogs', () => {
    expect(getMessages('bn')).toBe(bn)
    expect(getMessages('en')).toBe(en)
  })

  it('keeps bn/en message key trees in sync', () => {
    const bnPaths = leafPaths(bn).filter((p) => !OPTIONAL_KEYS.has(p)).sort()
    const enPaths = leafPaths(en).filter((p) => !OPTIONAL_KEYS.has(p)).sort()
    expect(enPaths).toEqual(bnPaths)
  })

  it('has non-empty string leaves in both catalogs', () => {
    for (const [locale, catalog] of [
      ['bn', bn],
      ['en', en],
    ] as const) {
      for (const path of leafPaths(catalog)) {
        const parts = path.replace(/\[(\d+)\]/g, '.$1').split('.')
        let cur: unknown = catalog
        for (const part of parts) {
          cur = (cur as Record<string, unknown>)[part]
        }
        expect(typeof cur, `${locale}:${path}`).toBe('string')
        expect(String(cur).trim().length, `${locale}:${path}`).toBeGreaterThan(
          0,
        )
      }
    }
  })

  it('exposes expected top-level UI sections', () => {
    const messages = getMessages('en')
    expect(Object.keys(messages).sort()).toEqual(
      [
        'about',
        'blogs',
        'categories',
        'common',
        'contact',
        'courses',
        'cta',
        'features',
        'footer',
        'hero',
        'instructors',
        'lang',
        'nav',
        'shop',
      ].sort(),
    )
  })

  it('has every blog text in both languages', () => {
    const bn = getMessages('bn').blogs
    const en = getMessages('en').blogs
    expect(Object.keys(bn).sort()).toEqual(Object.keys(en).sort())
    for (const value of [...Object.values(bn), ...Object.values(en)]) {
      expect(value.trim()).not.toBe('')
    }
    expect(bn.minRead).toContain('{n}')
    expect(en.minRead).toContain('{n}')
  })

  it('keeps feature item counts aligned across locales', () => {
    expect(getMessages('bn').features.items).toHaveLength(
      getMessages('en').features.items.length,
    )
  })

  it('keeps category item counts aligned across locales', () => {
    expect(getMessages('bn').categories.items).toHaveLength(
      getMessages('en').categories.items.length,
    )
    expect(getMessages('en').categories.items).toHaveLength(7)
  })

  it('keeps about section list counts aligned across locales', () => {
    const bn = getMessages('bn').about
    const en = getMessages('en').about
    expect(bn.stats).toHaveLength(en.stats.length)
    expect(bn.pillars).toHaveLength(en.pillars.length)
    expect(bn.offers).toHaveLength(en.offers.length)
    expect(en.stats).toHaveLength(4)
    expect(en.pillars).toHaveLength(3)
    expect(en.offers).toHaveLength(6)
  })
})
