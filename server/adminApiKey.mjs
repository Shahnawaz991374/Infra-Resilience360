/**
 * Admin API protection: clients send `x-admin-key` (see VITE_ADMIN_API_KEY / ADMIN_API_KEY).
 * Skips OPTIONS (CORS preflight).
 */
export function getExpectedAdminApiKey() {
  return String(process.env.ADMIN_API_KEY ?? 'secure-key').trim()
}

export function assertAdminApiKey(req, res) {
  const expected = getExpectedAdminApiKey()
  const got = String(req.get('x-admin-key') ?? req.headers['x-admin-key'] ?? '').trim()
  if (got !== expected) {
    res.status(403).json({ error: 'Unauthorized' })
    return false
  }
  return true
}
