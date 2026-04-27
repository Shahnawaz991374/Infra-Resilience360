const DEFAULT_API_BASE_URL = 'https://api.sustainablesolution360.com'

const API_BASE_URL = String(import.meta.env.VITE_API_URL ?? DEFAULT_API_BASE_URL)
  .trim()
  .replace(/\/+$/, '')

if (!API_BASE_URL) {
  console.error('❌ VITE_API_URL is not defined')
}

export default API_BASE_URL
