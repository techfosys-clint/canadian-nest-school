import fs from 'fs'
import path from 'path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getLocalVideoObject } from './stream'

const DIR = path.join(process.cwd(), 'storage', 'study-materials')
const NAME = `zz-stream-test-${process.pid}.mp4`
const FILE = path.join(DIR, NAME)

async function readAll(stream: ReadableStream) {
  const chunks: Uint8Array[] = []
  const reader = stream.getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
  }
  return Buffer.concat(chunks).toString()
}

describe('getLocalVideoObject (no bucket)', () => {
  beforeAll(() => {
    fs.mkdirSync(DIR, { recursive: true })
    fs.writeFileSync(FILE, '0123456789')
  })
  afterAll(() => fs.rmSync(FILE, { force: true }))

  it('serves the whole file', async () => {
    const obj = (await getLocalVideoObject(`study-materials/${NAME}`))!
    expect(obj.ContentType).toBe('video/mp4')
    expect(obj.ContentLength).toBe(10)
    expect(obj.ContentRange).toBeUndefined()
    expect(await readAll(obj.Body)).toBe('0123456789')
  })

  it('serves byte ranges for seeking', async () => {
    const obj = (await getLocalVideoObject(`study-materials/${NAME}`, 'bytes=2-5'))!
    expect(obj.ContentRange).toBe('bytes 2-5/10')
    expect(obj.ContentLength).toBe(4)
    expect(await readAll(obj.Body)).toBe('2345')
  })

  it('accepts the older videos/ key form', async () => {
    expect(await getLocalVideoObject(`videos/${NAME}`)).not.toBeNull()
  })

  it('refuses paths outside the video folder', async () => {
    expect(await getLocalVideoObject('study-materials/../../.env.local')).toBeNull()
    expect(await getLocalVideoObject('ebooks/whatever.webp')).toBeNull()
    expect(await getLocalVideoObject('study-materials/missing.mp4')).toBeNull()
  })
})
