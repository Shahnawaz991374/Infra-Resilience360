/**
 * Loads the same JSON as `src/data/homepageStaticDefaults.json` (migration baseline).
 */
import { readFileSync } from 'fs'
import { fileURLToPath } from 'url'
import path from 'path'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

let cached = null

export function loadHomepageStaticDefaults() {
  if (!cached) {
    const jsonPath = path.join(__dirname, '..', 'src', 'data', 'homepageStaticDefaults.json')
    cached = JSON.parse(readFileSync(jsonPath, 'utf8'))
  }
  return cached
}

/** Strip fields not stored in MongoDB (snapshot is API-only). */
export function getHomepageDefaultsForInsert() {
  const d = loadHomepageStaticDefaults()
  const { staticSnapshot: _s, ...rest } = d
  return rest
}
