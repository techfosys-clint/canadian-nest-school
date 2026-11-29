import fs from 'fs'
import path from 'path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

/**
 * The live site on Coolify has no S3/R2 bucket, so uploads must work from the
 * server's disk. These tests load lib/storage with the bucket settings
 * removed and check every folder the app uses.
 */
const created: string[] = []

describe('storage without a bucket (local disk)', () => {
  let storage: typeof import('./storage')

  beforeAll(async () => {
    for (const key of ['S3_ENDPOINT', 'S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY']) {
      vi.stubEnv(key, '')
    }
    vi.resetModules()
    storage = await import('./storage')
  })

  afterAll(() => {
    for (const file of created) fs.rmSync(file, { force: true })
    vi.unstubAllEnvs()
  })

  it('is in local mode', () => {
    expect(storage.isS3Configured).toBe(false)
  })

  it.each([
    ['ebooks', 'storage/ebooks', (name: string) => name],
    ['study-materials', 'storage/study-materials', (name: string) => `/api/study-materials/download?file=${name}`],
    ['media', 'public/media', (name: string) => `/media/${name}`],
  ] as const)('saves and reads %s files', async (folder, dir, expectedUrl) => {
    const name = `zz-storage-test-${process.pid}-${folder}.bin`
    created.push(path.join(process.cwd(), dir, name))
    const url = await storage.uploadToStorage(Buffer.from('hello'), name, folder, 'application/octet-stream')
    expect(url).toBe(expectedUrl(name))
    expect(fs.existsSync(path.join(process.cwd(), dir, name))).toBe(true)
    const read = await storage.getFromStorage(name, folder)
    expect(read?.buffer.toString()).toBe('hello')
  })

  it('refuses paths that try to leave the folder', async () => {
    expect(await storage.getFromStorage('../.env.local', 'ebooks')).toBeNull()
  })
})
