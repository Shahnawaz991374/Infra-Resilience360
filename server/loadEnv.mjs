/**
 * Load `.env` from repo root before any other server modules read `process.env`.
 * Imported first from `server/index.mjs` (and transitively from `server.js`).
 */
import dotenv from 'dotenv'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootEnv = path.resolve(__dirname, '..', '.env')
dotenv.config({ path: rootEnv })
dotenv.config()
