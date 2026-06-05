/**
 * Auth routes (placeholder).
 *
 * The production app does not require interactive authentication for core flows.
 * This module exists so the backend entry can safely import and register routes
 * without failing at startup when optional auth modules are absent.
 */

export function registerAuthRoutes(app) {
  if (!app) return

  // Minimal probe endpoint (stable JSON, no auth required).
  app.get('/api/auth/status', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.status(200).json({ ok: true })
  })
}

