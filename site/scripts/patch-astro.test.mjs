// The content data store must save every entry, even when the final save
// arrives while an earlier one is still writing (see patch-astro.mjs).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const { MutableDataStore } = await import(
  new URL('../node_modules/astro/dist/content/mutable-data-store.js', import.meta.url)
)

test('a save that overlaps an earlier one keeps the newest entries', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'data-store-'))
  const file = pathToFileURL(join(dir, 'data-store.json'))
  try {
    const store = await MutableDataStore.fromFile(file)
    // Enough that a write takes a while, as the site's rendered pages do.
    for (let i = 0; i < 200; i++) store.set('docs', `p${i}`, { id: `p${i}`, body: 'x'.repeat(100_000) })
    // Past the 500 ms debounce: that save is writing when the last entry arrives.
    await new Promise((resolve) => setTimeout(resolve, 501))
    store.set('docs', 'late', { id: 'late' })
    await store.waitUntilSaveComplete()

    const saved = await MutableDataStore.fromString(readFileSync(file, 'utf8'))
    assert.equal(saved.values('docs').length, 201)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
