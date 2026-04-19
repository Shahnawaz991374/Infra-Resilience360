/**
 * Static server for admin-only Railway (or similar) deploys.
 * Run after `npm run build` — serves Vite output from ./dist.
 * Railway: Build `npm run build`, Start `npm run start:admin`
 */
import express from 'express'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const app = express()

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const distPath = path.join(__dirname, 'dist')

app.get('/health', (_req, res) => {
  res.status(200).type('text/plain').send('ok')
})

app.use(express.static(distPath))

app.use((req, res) => {
  const adminHtml = path.join(distPath, 'admin.html')
  const indexHtml = path.join(distPath, 'index.html')
  const fallback = existsSync(adminHtml) ? adminHtml : indexHtml
  res.sendFile(path.resolve(fallback))
})

const PORT = Number(process.env.PORT) || 10000

app.listen(PORT, '0.0.0.0', () => {
  console.log('Admin static server listening on', PORT)
})
