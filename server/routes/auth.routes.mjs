/**
 * JWT auth for NET360 Preparation web app (/profile). Separate from CMS admin-key routes.
 */
import bcrypt from 'bcryptjs'
import express from 'express'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import { getMongoConnectionState, isMongoConnected } from '../mongoConnection.mjs'
import { PlatformUser } from '../models/PlatformUser.js'

function normalizeEnv(value, fallback = '') {
  return String(value ?? fallback)
    .trim()
    .replace(/^['"]|['"]$/g, '')
}

function jwtSecret() {
  return normalizeEnv(process.env.JWT_SECRET || process.env.ACCESS_TOKEN_SECRET)
}

function signUserToken(payload) {
  const secret = jwtSecret()
  if (!secret) {
    throw new Error('JWT_SECRET (or ACCESS_TOKEN_SECRET) must be configured for auth.')
  }
  const expiresIn = normalizeEnv(process.env.JWT_EXPIRES_IN, '7d') || '7d'
  return jwt.sign(payload, secret, {
    expiresIn,
    issuer: normalizeEnv(process.env.JWT_ISSUER, 'net360'),
    audience: normalizeEnv(process.env.JWT_AUDIENCE, 'net360-web'),
  })
}

function jsonBody(req) {
  const b = req.body
  if (b && typeof b === 'object' && !Array.isArray(b)) return b
  return {}
}

function bearer(req) {
  const h = String(req.headers?.authorization ?? '').trim()
  if (!/^bearer\s+/i.test(h)) return ''
  return h.replace(/^bearer\s+/i, '').trim()
}

/** @param {express.Application} app */
export function registerAuthRoutes(app) {
  const router = express.Router()

  router.get('/login', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.status(405).json({ ok: false, error: 'Method not allowed.' })
  })

  router.post('/recovery', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    // Placeholder: wire Resend/Brevo when ready; avoids leaking whether email exists.
    res.status(204).end()
  })

  router.post('/register', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    const body = jsonBody(req)
    const email = String(body.email ?? '')
      .trim()
      .toLowerCase()
    const password = String(body.password ?? '')
    const displayName = String(body.name ?? body.displayName ?? '').trim()

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ ok: false, error: 'Valid email is required.' })
      return
    }
    if (password.length < 8) {
      res.status(400).json({ ok: false, error: 'Password must be at least 8 characters.' })
      return
    }

    try {
      if (!jwtSecret()) {
        res.status(503).json({ ok: false, error: 'Auth is not configured on the server (JWT_SECRET).' })
        return
      }
      if (!isMongoConnected()) {
        res.status(503).json({
          ok: false,
          error: 'Database unavailable.',
          mongo: getMongoConnectionState(),
        })
        return
      }

      const existing = await PlatformUser.findOne({ email }).lean().exec()
      if (existing) {
        res.status(409).json({ ok: false, error: 'An account already exists with this email.' })
        return
      }

      const passwordHash = await bcrypt.hash(password, 12)
      const doc = await PlatformUser.create({ email, passwordHash, displayName })

      const token = signUserToken({ sub: String(doc._id), email })

      res.status(201).json({
        ok: true,
        token,
        user: {
          id: String(doc._id),
          email: doc.email,
          displayName: doc.displayName ?? '',
        },
      })
    } catch (err) {
      if (String(err?.code) === '11000') {
        res.status(409).json({ ok: false, error: 'An account already exists with this email.' })
        return
      }
      console.error('[auth] register:', err instanceof Error ? err.message : err)
      res.status(500).json({ ok: false, error: 'Registration failed.' })
    }
  })

  router.post('/login', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    const body = jsonBody(req)
    const email = String(body.email ?? '')
      .trim()
      .toLowerCase()
    const password = String(body.password ?? '')

    if (!email || !password) {
      res.status(400).json({ ok: false, error: 'Email and password are required.' })
      return
    }

    try {
      if (!jwtSecret()) {
        res.status(503).json({ ok: false, error: 'Auth is not configured on the server (JWT_SECRET).' })
        return
      }
      if (!isMongoConnected()) {
        res.status(503).json({
          ok: false,
          error: 'Database unavailable.',
          mongo: getMongoConnectionState(),
        })
        return
      }

      const user = await PlatformUser.findOne({ email }).exec()
      if (!user?.passwordHash) {
        res.status(401).json({ ok: false, error: 'Invalid email or password.' })
        return
      }

      const okPw = await bcrypt.compare(password, user.passwordHash)
      if (!okPw) {
        res.status(401).json({ ok: false, error: 'Invalid email or password.' })
        return
      }

      const token = signUserToken({ sub: String(user._id), email: user.email })

      res.status(200).json({
        ok: true,
        token,
        user: {
          id: String(user._id),
          email: user.email,
          displayName: user.displayName ?? '',
        },
      })
    } catch (err) {
      console.error('[auth] login:', err instanceof Error ? err.message : err)
      res.status(500).json({ ok: false, error: 'Login failed.' })
    }
  })

  router.get('/me', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    const token = bearer(req)
    const secret = jwtSecret()

    if (!secret) {
      res.status(503).json({ ok: false, error: 'Auth is not configured on the server.' })
      return
    }

    if (!token) {
      res.status(401).json({ ok: false, error: 'Not authenticated.' })
      return
    }

    try {
      const decoded = jwt.verify(token, secret, {
        issuer: normalizeEnv(process.env.JWT_ISSUER, 'net360'),
        audience: normalizeEnv(process.env.JWT_AUDIENCE, 'net360-web'),
      })
      const sub = typeof decoded?.sub === 'string' ? decoded.sub : ''
      const emailClaim = typeof decoded?.email === 'string' ? decoded.email : ''

      if (!mongoose.isValidObjectId(sub) && !emailClaim) {
        res.status(401).json({ ok: false, error: 'Invalid token.' })
        return
      }

      if (!isMongoConnected()) {
        res.status(503).json({ ok: false, error: 'Database unavailable.', mongo: getMongoConnectionState() })
        return
      }

      const user =
        sub && mongoose.isValidObjectId(sub) ?
          await PlatformUser.findById(sub).lean().exec()
        : emailClaim ?
          await PlatformUser.findOne({ email: emailClaim.toLowerCase() }).lean().exec()
        : null

      if (!user) {
        res.status(404).json({ ok: false, error: 'User not found.' })
        return
      }

      res.status(200).json({
        ok: true,
        user: {
          id: String(user._id),
          email: user.email,
          displayName: user.displayName ?? '',
        },
      })
    } catch (err) {
      res.status(401).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Invalid token.',
      })
    }
  })

  app.use('/api/auth', router)
}
