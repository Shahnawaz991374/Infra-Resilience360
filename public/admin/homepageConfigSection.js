/**
 * Homepage CMS: mirror matches public app; all editing via inline popovers (no bottom forms).
 * Depends on ./homepage-mirror.css
 */

import { resolveMainAppIndexUrl } from './adminAppLinks.js'

const HOMEPAGE_ROUTE_ALIASES = {
  'disaster-dashboard': 'disasterDashboard',
  'material-hubs': 'materialHubs',
  'infra-models': 'infraModels',
  'design-toolkit': 'designToolkit',
  'smart-construction': 'smartConstruction',
  'building-codes': 'pgbc',
  'best-practices': 'bestPractices',
  'readiness-calculator': 'readiness',
  'learn-train': 'learn',
  'live-earthquake': 'riskMaps',
  'live-earthquake-alerts': 'riskMaps',
  'retrofit-guide': 'retrofit',
  'resilience-models': 'infraModels',
  'resilience-infra-models': 'infraModels',
}

function normalizeHomepageCardRoute(route) {
  const s = String(route ?? '').trim()
  if (!s) return ''
  const lower = s.toLowerCase().replace(/_/g, '-')
  if (HOMEPAGE_ROUTE_ALIASES[lower]) return HOMEPAGE_ROUTE_ALIASES[lower]
  return s
}

/** Must match App.tsx adminFullAccessSectionKeys (all 11 home sections). */
const HP_ADMIN_FULL_KEYS = [
  'retrofit',
  'infraModels',
  'designToolkit',
  'smartConstruction',
  'materialHubs',
  'pgbc',
  'bestPractices',
  'readiness',
  'learn',
  'riskMaps',
  'disasterDashboard',
]

const HP_KEYS_BY_ROLE = {
  'Engineer / Planner': [
    'retrofit',
    'infraModels',
    'designToolkit',
    'smartConstruction',
    'materialHubs',
    'pgbc',
    'bestPractices',
  ],
  'Contractor / Builder': ['retrofit', 'materialHubs', 'smartConstruction', 'bestPractices', 'learn'],
  'Homeowner / Resident': [
    'retrofit',
    'readiness',
    'smartConstruction',
    'bestPractices',
    'learn',
    'riskMaps',
    'disasterDashboard',
  ],
  'Admin (Full Access)': [...HP_ADMIN_FULL_KEYS],
}

const HP_CARD_META = {
  bestPractices: { icon: '📘', tone: 'tone-a' },
  riskMaps: { icon: '🌍', tone: 'tone-b' },
  designToolkit: { icon: '🏗️', tone: 'tone-c' },
  infraModels: { icon: '🧱', tone: 'tone-d' },
  disasterDashboard: { icon: '🚨', tone: 'tone-g' },
  materialHubs: { icon: '🏗️', tone: 'tone-b' },
  pgbc: { icon: '🏛️', tone: 'tone-c' },
  retrofitCalculator: { icon: '🧮', tone: 'tone-f' },
  applyRegion: { icon: '📍', tone: 'tone-d' },
  readiness: { icon: '📊', tone: 'tone-e' },
  retrofit: { icon: '🧰', tone: 'tone-f' },
  smartConstruction: { icon: '📐', tone: 'tone-h' },
  learn: { icon: '📚', tone: 'tone-h' },
  settings: { icon: '⚙️', tone: 'tone-e' },
}

const HP_EN_LABELS = {
  bestPractices: { title: 'Best Practices', subtitle: 'Global Infrastructure Solutions' },
  riskMaps: { title: 'Live Earthquake Alerts', subtitle: 'View Live Earthquake Alerts' },
  designToolkit: { title: 'Design Toolkit', subtitle: 'Tools for Engineers' },
  infraModels: { title: 'Resilience Infra Models', subtitle: 'AI Visual Catalog' },
  disasterDashboard: { title: 'Disaster Dashboard', subtitle: 'Emergency Monitoring Portal' },
  materialHubs: { title: 'Material Hubs', subtitle: 'Digital Material Hub Portal' },
  pgbc: { title: 'Building Codes', subtitle: 'Sustainable Building Standards' },
  retrofitCalculator: { title: 'Retrofit Calculator', subtitle: 'AI Defect Cost Workflow' },
  applyRegion: { title: 'Construct in my Region', subtitle: 'District-Specific Guidance' },
  readiness: { title: 'Readiness Calculator', subtitle: 'Assess Your Preparedness' },
  retrofit: { title: 'Retrofit Guide', subtitle: 'Upgrade Existing Structures' },
  smartConstruction: { title: 'Smart Construction', subtitle: 'AI-Guided Construction Planner' },
  learn: { title: 'Learn & Train', subtitle: 'Guides, Courses, Videos' },
  settings: { title: 'Settings', subtitle: 'Manage Preferences' },
}

function hpHexToRgba(hex, alpha) {
  const raw = String(hex ?? '')
    .trim()
    .replace(/^#/, '')
  if (raw.length !== 3 && raw.length !== 6) return hex
  const full =
    raw.length === 3
      ? raw
          .split('')
          .map((c) => c + c)
          .join('')
      : raw
  const n = parseInt(full, 16)
  if (Number.isNaN(n)) return hex
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  const a = Math.min(1, Math.max(0, alpha))
  return `rgba(${r},${g},${b},${a})`
}

export function hpNormalizeCard(c) {
  const tr =
    typeof c?.transparency === 'number' && Number.isFinite(c.transparency) ? c.transparency : 1
  const sz = String(c?.size || 'medium').toLowerCase()
  const size = sz === 'small' || sz === 'sm' ? 'small' : sz === 'large' || sz === 'lg' ? 'large' : 'medium'
  const br = Number(c?.borderRadius)
  const routeNorm = normalizeHomepageCardRoute(c?.route)
  const idRaw = String(c?.id ?? '').trim()
  const idNorm = normalizeHomepageCardRoute(idRaw) || idRaw || routeNorm
  return {
    id: idNorm,
    title: String(c?.title ?? ''),
    subtitle: String(c?.subtitle ?? ''),
    route: routeNorm,
    color: String(c?.color ?? ''),
    textColor: String(c?.textColor ?? ''),
    backgroundImage: String(c?.backgroundImage ?? ''),
    icon: String(c?.icon ?? ''),
    transparency: Math.min(1, Math.max(0, tr)),
    size,
    borderRadius: Number.isFinite(br) && br > 0 ? Math.min(48, Math.max(1, Math.round(br))) : 0,
    shadow: c?.shadow !== false,
    enabled: c?.enabled !== false,
  }
}

function hpCardsForRole(rows, role) {
  const allowed = new Set(HP_KEYS_BY_ROLE[role] || [])
  return rows
    .map((card, globalIndex) => ({ card, globalIndex }))
    .filter(({ card }) => {
      if (card.enabled === false) return false
      const route = normalizeHomepageCardRoute(card.route)
      if (!route) return false
      return allowed.has(route)
    })
}

function hpCardVisualStyle(card) {
  const tr = card.transparency ?? 1
  const st = {}
  const bg = String(card.backgroundImage || '').trim()
  if (bg) {
    const u = bg
    st.backgroundImage = `linear-gradient(180deg, rgba(0,0,0,0.42), rgba(0,0,0,0.22)), url("${u}")`
    st.backgroundSize = 'cover'
    st.backgroundPosition = 'center'
  } else if (card.color && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(card.color.trim())) {
    st.background = hpHexToRgba(card.color.trim(), tr)
  } else if (card.color) {
    st.background = card.color
    if (tr < 1) st.opacity = String(tr)
  }
  if (card.borderRadius > 0) st.borderRadius = `${card.borderRadius}px`
  if (card.shadow === false) st.boxShadow = 'none'
  return st
}

export async function renderHomepageConfigSection({
  sectionBody,
  api,
  apiForm,
  escapeHtml,
  showToast,
  setButtonLoading,
  setError,
  HOMEPAGE_CARD_ROUTE_OPTIONS,
}) {
  sectionBody.innerHTML = '<div class="loading-inline">Loading homepage configuration…</div>'
  let cfg = {}
  try {
    cfg = await api('/api/homepage-config')
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Could not load homepage configuration.'
    setError(msg)
    sectionBody.innerHTML = `<div class="card panel-block"><p class="muted">${escapeHtml(msg)}</p></div>`
    return
  }

  const snap = cfg.staticSnapshot || {}
  const initialCardsSnapshot = JSON.parse(JSON.stringify(Array.isArray(cfg.cards) ? cfg.cards : []))
  let cardRows = Array.isArray(cfg.cards) ? cfg.cards.map((c) => hpNormalizeCard(c)) : []
  let previewRole = 'Admin (Full Access)'
  const pendingIcon = {}
  const pendingBg = {}
  let stagedBackgroundImageFile = null
  let stagedBackgroundVideoFile = null

  let draftTitle = cfg.text?.title ?? ''
  let draftSubtitle = cfg.text?.subtitle ?? ''
  let draftColors = {
    primary: cfg.colors?.primary || '#005f73',
    secondary: cfg.colors?.secondary || '#0a9396',
    text: cfg.colors?.text || '#0b1a2b',
  }
  let draftVideoEnabled = Boolean(cfg.isVideoEnabled)

  const reindexPending = (removedGi) => {
    const shift = (map) => {
      const next = {}
      Object.keys(map).forEach((k) => {
        const i = Number(k)
        if (Number.isNaN(i)) return
        if (i < removedGi) next[i] = map[i]
        else if (i > removedGi) next[i - 1] = map[i]
      })
      Object.keys(map).forEach((k) => {
        delete map[k]
      })
      Object.assign(map, next)
    }
    shift(pendingIcon)
    shift(pendingBg)
  }

  const routeOptionsHtml = HOMEPAGE_CARD_ROUTE_OPTIONS.map(
    ([value, label]) => `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`,
  ).join('')

  const root = document.createElement('div')
  root.className = 'hp-cms-root'
  root.innerHTML = `
    <form id="hpCmsForm" class="hp-cms-form">
      <div class="hp-cms-toolbar card panel-block">
        <div class="hp-cms-toolbar-row">
          <div>
            <h3 class="hp-cms-title">Homepage editor</h3>
            <p class="muted hp-cms-lead">This preview matches the public app. <strong>Click</strong> hero text, a card, or <strong>Page</strong> to edit. Save publishes to MongoDB/S3.</p>
          </div>
          <div class="hp-cms-toolbar-actions">
            <label class="hp-inline"><span title="Role filter (same as app)">Preview as role</span>
              <select name="previewRole" id="hpPreviewRole">
                <option>Engineer / Planner</option>
                <option>Contractor / Builder</option>
                <option>Homeowner / Resident</option>
                <option selected>Admin (Full Access)</option>
              </select>
            </label>
            <button type="button" class="secondary" id="hpAddCard">Add card</button>
            <button type="submit" class="hp-save-btn" id="hpSaveBtn">Save homepage</button>
          </div>
        </div>
      </div>

      <div class="hp-mirror-wrap card panel-block">
        <div class="hp-mirror-header hp-mirror-header--inline">
          <h4>Live mirror</h4>
          <button type="button" class="hp-page-edit-btn" id="hpPageSettingsBtn" title="Background, colors, hero copy">Page</button>
        </div>
        <input type="file" id="hpHiddenBg" accept="image/*" hidden />
        <input type="file" id="hpHiddenVid" accept="video/*" hidden />
        <div id="hpMirrorShell" class="hp-mirror-surface app-shell resilience-bg-shell home-shell">
          <video id="hpMirrorVideo" class="home-bg-video" style="display:none" muted playsinline loop autoplay></video>
          <header class="navbar home-navbar hp-mirror-navbar">
            <div class="brand hp-mirror-brand">
              <img src="/NDMA-logo.png" alt="" class="ndma-logo" />
              <div class="logo-badge">Resilience360°</div>
              <div class="hero-title-wrap">
                <h1 class="hero-title hp-editable-hero" id="hpMirrorHeroTitle" tabindex="0" title="Click to edit hero">Hero</h1>
                <p class="hero-subtitle hp-editable-hero" id="hpMirrorHeroSub" tabindex="0" title="Click to edit hero">Subtitle</p>
              </div>
            </div>
            <div class="nav-controls hp-mirror-fake-nav">
              <span class="hp-pill">Language</span>
              <span class="hp-pill">Role</span>
            </div>
          </header>
          <main class="hp-mirror-main">
            <section id="hpMirrorGrid" class="home-card-grid hp-mirror-grid"></section>
            <section class="home-bottom-strip hp-mirror-strip">
              <p>Footer strip (preview)</p>
              <button type="button" disabled>Settings</button>
            </section>
          </main>
        </div>
      </div>
    </form>
  `

  sectionBody.innerHTML = ''
  sectionBody.appendChild(root)

  const form = root.querySelector('#hpCmsForm')
  const mirrorShell = root.querySelector('#hpMirrorShell')
  const mirrorGrid = root.querySelector('#hpMirrorGrid')
  const mirrorVideo = root.querySelector('#hpMirrorVideo')
  const mirrorHeroTitle = root.querySelector('#hpMirrorHeroTitle')
  const mirrorHeroSub = root.querySelector('#hpMirrorHeroSub')
  const previewRoleSel = root.querySelector('#hpPreviewRole')
  const saveBtn = root.querySelector('#hpSaveBtn')
  const hiddenBg = root.querySelector('#hpHiddenBg')
  const hiddenVid = root.querySelector('#hpHiddenVid')

  let popoverEl = null
  let popoverCloseHandler = null

  const closePopover = () => {
    if (popoverEl) {
      popoverEl.remove()
      popoverEl = null
    }
    if (popoverCloseHandler) {
      document.removeEventListener('click', popoverCloseHandler)
      document.removeEventListener('keydown', popoverCloseHandler)
      popoverCloseHandler = null
    }
  }

  const positionPopover = (anchor, el) => {
    const r = anchor.getBoundingClientRect()
    const pad = 8
    el.style.position = 'fixed'
    el.style.maxWidth = 'min(420px, calc(100vw - 24px))'
    el.style.zIndex = '10050'
    document.body.appendChild(el)
    const place = () => {
      const w = el.offsetWidth || 400
      let left = r.left
      if (left + w > window.innerWidth - 16) left = Math.max(8, window.innerWidth - w - 16)
      el.style.left = `${left}px`
      const elH = el.offsetHeight
      let top = r.bottom + pad
      if (top + elH > window.innerHeight - 8) top = Math.max(8, r.top - pad - elH)
      el.style.top = `${top}px`
    }
    requestAnimationFrame(() => requestAnimationFrame(place))
  }

  const openPopover = (anchor, html) => {
    closePopover()
    const el = document.createElement('div')
    el.className = 'hp-inline-popover card'
    el.innerHTML = html
    popoverEl = el
    positionPopover(anchor, el)
    popoverCloseHandler = (e) => {
      if (e.type === 'keydown' && e.key === 'Escape') {
        closePopover()
        return
      }
      if (
        e.type === 'click' &&
        popoverEl &&
        !popoverEl.contains(e.target) &&
        !anchor.contains?.(e.target)
      ) {
        closePopover()
      }
    }
    setTimeout(() => {
      document.addEventListener('click', popoverCloseHandler)
      document.addEventListener('keydown', popoverCloseHandler)
    }, 0)
    el.addEventListener('click', (ev) => ev.stopPropagation())
    return el
  }

  const applyHeroMirror = () => {
    const t =
      String(draftTitle || '').trim() || cfg.hero?.title?.trim() || snap.heroTitle || 'Hero title'
    const s =
      String(draftSubtitle || '').trim() ||
      cfg.hero?.subtitle?.trim() ||
      snap.heroSubtitle ||
      'Hero subtitle'
    const ct = draftColors.text || '#0b1a2b'
    mirrorHeroTitle.textContent = t
    mirrorHeroSub.textContent = s
    mirrorHeroTitle.style.color = ct
    mirrorHeroSub.style.color = ct
  }

  const syncShellBackground = () => {
    const cp = draftColors.primary || '#005f73'
    const cs = draftColors.secondary || '#0a9396'
    const useVid = draftVideoEnabled && String(cfg.backgroundVideo || '').trim()

    if (useVid) {
      mirrorVideo.style.display = ''
      mirrorVideo.src = cfg.backgroundVideo
      mirrorShell.classList.add('home-over-video')
      mirrorShell.style.backgroundImage = 'none'
    } else {
      mirrorVideo.style.display = 'none'
      mirrorVideo.removeAttribute('src')
      mirrorShell.classList.remove('home-over-video')
      const img = String(cfg.backgroundImage || '').trim()
      if (img) {
        mirrorShell.style.backgroundImage = `linear-gradient(180deg, rgba(0,0,0,0.28), rgba(0,0,0,0.12)), url("${img}")`
        mirrorShell.style.backgroundSize = 'cover'
        mirrorShell.style.backgroundPosition = 'center'
        mirrorShell.style.backgroundAttachment = 'fixed'
      } else {
        mirrorShell.style.backgroundImage = `linear-gradient(135deg, ${cp}55, ${cs}88), linear-gradient(180deg, rgba(0,0,0,0.5), rgba(0,0,0,0.3))`
      }
    }
  }

  const openHeroPopover = (anchor) => {
    openPopover(
      anchor,
      `
      <h4 class="hp-pop-title">Hero text</h4>
      <label class="hp-pop-field"><span>Title</span>
        <input type="text" id="hpPopHeroTitle" value="${escapeHtml(draftTitle)}" placeholder="${escapeHtml(snap.heroTitle || '')}" /></label>
      <label class="hp-pop-field"><span>Subtitle</span>
        <input type="text" id="hpPopHeroSub" value="${escapeHtml(draftSubtitle)}" placeholder="${escapeHtml(snap.heroSubtitle || '')}" /></label>
      <label class="hp-pop-field"><span>Hero text color</span>
        <input type="color" id="hpPopHeroColor" value="${escapeHtml(/^#/.test(draftColors.text) ? draftColors.text : '#0b1a2b')}" /></label>
      <p class="muted hp-mini">Empty title/subtitle uses i18n in the app when cleared on save.</p>
    `,
    )
    const pop = popoverEl
    pop.querySelector('#hpPopHeroTitle').addEventListener('input', (ev) => {
      draftTitle = ev.target.value
      applyHeroMirror()
    })
    pop.querySelector('#hpPopHeroSub').addEventListener('input', (ev) => {
      draftSubtitle = ev.target.value
      applyHeroMirror()
    })
    pop.querySelector('#hpPopHeroColor').addEventListener('input', (ev) => {
      draftColors.text = ev.target.value
      applyHeroMirror()
    })
  }

  const openPagePopover = (anchor) => {
    openPopover(
      anchor,
      `
      <h4 class="hp-pop-title">Page background &amp; theme</h4>
      <div class="hp-pop-grid">
        <label><span>Primary</span><input type="color" id="hpPopCp" value="${escapeHtml(draftColors.primary)}" /></label>
        <label><span>Secondary</span><input type="color" id="hpPopCs" value="${escapeHtml(draftColors.secondary)}" /></label>
      </div>
      <label class="switch-row hp-pop-switch"><span>Use video background when URL is set</span>
        <input type="checkbox" id="hpPopVidEn" ${draftVideoEnabled ? 'checked' : ''} /></label>
      <label class="hp-pop-field"><span>Background image</span>
        <button type="button" class="secondary" id="hpPopPickBg">Choose file…</button>
        <span class="muted hp-mini" id="hpPopBgLbl"></span></label>
      <label class="hp-pop-field"><span>Background video</span>
        <button type="button" class="secondary" id="hpPopPickVid">Choose file…</button>
        <span class="muted hp-mini" id="hpPopVidLbl"></span></label>
    `,
    )
    const pop = popoverEl
    const lblBg = pop.querySelector('#hpPopBgLbl')
    const lblVid = pop.querySelector('#hpPopVidLbl')
    lblBg.textContent = cfg.backgroundImage ? 'URL set (replace on save)' : 'None'
    lblVid.textContent = cfg.backgroundVideo ? 'URL set (replace on save)' : 'None'

    const bindColor = (id, key) => {
      pop.querySelector(id).addEventListener('input', (ev) => {
        draftColors[key] = ev.target.value
        syncShellBackground()
        applyHeroMirror()
      })
    }
    bindColor('#hpPopCp', 'primary')
    bindColor('#hpPopCs', 'secondary')

    pop.querySelector('#hpPopVidEn').addEventListener('change', (ev) => {
      draftVideoEnabled = ev.target.checked
      syncShellBackground()
    })

    pop.querySelector('#hpPopPickBg').onclick = () => hiddenBg.click()
    pop.querySelector('#hpPopPickVid').onclick = () => hiddenVid.click()
  }

  hiddenBg.addEventListener('change', (ev) => {
    const f = ev.target.files?.[0]
    if (f) {
      stagedBackgroundImageFile = f
      const url = URL.createObjectURL(f)
      cfg = { ...cfg, backgroundImage: url }
      syncShellBackground()
    }
    ev.target.value = ''
  })
  hiddenVid.addEventListener('change', (ev) => {
    const f = ev.target.files?.[0]
    if (f) {
      stagedBackgroundVideoFile = f
      const url = URL.createObjectURL(f)
      cfg = { ...cfg, backgroundVideo: url }
      syncShellBackground()
    }
    ev.target.value = ''
  })

  mirrorHeroTitle.addEventListener('click', (e) => {
    e.preventDefault()
    e.stopPropagation()
    openHeroPopover(mirrorHeroTitle)
  })
  mirrorHeroSub.addEventListener('click', (e) => {
    e.preventDefault()
    e.stopPropagation()
    openHeroPopover(mirrorHeroSub)
  })

  root.querySelector('#hpPageSettingsBtn').addEventListener('click', (e) => {
    e.preventDefault()
    e.stopPropagation()
    openPagePopover(root.querySelector('#hpPageSettingsBtn'))
  })

  const openCardPopover = (anchor, gi) => {
    const card = cardRows[gi]
    if (!card) return
    const pct = Math.round((card.transparency ?? 1) * 100)
    openPopover(
      anchor,
      `
      <h4 class="hp-pop-title">Card ${gi + 1}</h4>
      <label class="hp-pop-field"><span>Title</span>
        <input type="text" data-f="title" value="${escapeHtml(card.title)}" /></label>
      <label class="hp-pop-field"><span>Subtitle</span>
        <input type="text" data-f="subtitle" value="${escapeHtml(card.subtitle)}" placeholder="i18n default" /></label>
      <label class="hp-pop-field"><span>Route</span>
        <select data-f="route">${routeOptionsHtml}</select></label>
      <label class="hp-pop-field"><span>Stable id</span>
        <input type="text" data-f="id" value="${escapeHtml(card.id)}" /></label>
      <label class="hp-pop-field"><span>Background color</span>
        <input type="color" data-f="color" value="${escapeHtml(/^#/.test(card.color) ? card.color : '#005f73')}" /></label>
      <label class="hp-pop-field"><span>Text color (hex, optional)</span>
        <input type="text" data-f="textColor" value="${escapeHtml(card.textColor)}" placeholder="#ffffff" /></label>
      <label class="hp-pop-field"><span>Transparency</span>
        <input type="range" data-f="transparency" min="0" max="100" value="${pct}" />
        <span data-tr-lbl>${pct}%</span></label>
      <label class="hp-pop-field"><span>Size</span>
        <select data-f="size">
          <option value="small">Small</option>
          <option value="medium">Medium</option>
          <option value="large">Large</option>
        </select></label>
      <label class="hp-pop-field"><span>Corner radius (px)</span>
        <input type="number" data-f="borderRadius" min="0" max="48" value="${card.borderRadius > 0 ? card.borderRadius : ''}" placeholder="default" /></label>
      <label class="switch-row"><span>Shadow</span><input type="checkbox" data-f="shadow" ${card.shadow !== false ? 'checked' : ''} /></label>
      <label class="switch-row"><span>Enabled</span><input type="checkbox" data-f="enabled" ${card.enabled !== false ? 'checked' : ''} /></label>
      <label class="hp-pop-field"><span>Icon upload</span><input type="file" data-f="iconFile" accept="image/*" /></label>
      <label class="hp-pop-field"><span>Card background image</span><input type="file" data-f="bgFile" accept="image/*" /></label>
      <button type="button" class="secondary" data-act="clear-icon">Reset icon</button>
      <p class="muted hp-mini">To hide this card from the home grid, turn off <strong>Enabled</strong> (defaults stay in config).</p>
    `,
    )
    const pop = popoverEl
    pop.querySelector('[data-f="route"]').value = card.route || HOMEPAGE_CARD_ROUTE_OPTIONS[0][0]
    pop.querySelector('[data-f="size"]').value = card.size || 'medium'

    const apply = () => {
      card.title = pop.querySelector('[data-f="title"]')?.value ?? ''
      card.subtitle = pop.querySelector('[data-f="subtitle"]')?.value ?? ''
      card.route = pop.querySelector('[data-f="route"]')?.value ?? ''
      card.id = pop.querySelector('[data-f="id"]')?.value?.trim() || card.route
      card.color = pop.querySelector('[data-f="color"]')?.value ?? ''
      card.textColor = pop.querySelector('[data-f="textColor"]')?.value ?? ''
      const tr = Number(pop.querySelector('[data-f="transparency"]')?.value)
      card.transparency = Number.isFinite(tr) ? Math.min(1, Math.max(0, tr / 100)) : 1
      card.size = pop.querySelector('[data-f="size"]')?.value || 'medium'
      const br = Number(pop.querySelector('[data-f="borderRadius"]')?.value)
      card.borderRadius = Number.isFinite(br) && br > 0 ? Math.min(48, Math.round(br)) : 0
      card.shadow = pop.querySelector('[data-f="shadow"]')?.checked ?? true
      card.enabled = pop.querySelector('[data-f="enabled"]')?.checked ?? true
      paintMirrorCards()
    }

    pop.querySelectorAll('[data-f]').forEach((el) => {
      if (el.matches('[data-f="iconFile"], [data-f="bgFile"]')) {
        el.addEventListener('change', (ev) => {
          const f = ev.target.files?.[0]
          const field = ev.target.getAttribute('data-f')
          if (field === 'iconFile' && f) {
            pendingIcon[gi] = f
          }
          if (field === 'bgFile' && f) {
            pendingBg[gi] = f
            card.backgroundImage = URL.createObjectURL(f)
          }
          apply()
        })
        return
      }
      el.addEventListener('input', () => {
        if (el.matches('[data-f="transparency"]')) {
          pop.querySelector('[data-tr-lbl]').textContent = `${el.value}%`
        }
        apply()
      })
      el.addEventListener('change', apply)
    })

    pop.querySelector('[data-act="clear-icon"]').onclick = () => {
      cardRows[gi].icon = ''
      delete pendingIcon[gi]
      apply()
    }
  }

  const paintMirrorCards = () => {
    mirrorGrid.innerHTML = ''
    const list = hpCardsForRole(cardRows, previewRole)
    list.forEach(({ card, globalIndex: gi }) => {
      const route = card.route
      const meta = HP_CARD_META[route] || { icon: '▫', tone: 'tone-a' }
      const labels = HP_EN_LABELS[route] || { title: route, subtitle: '' }
      const title = card.title?.trim() || labels.title
      const subtitle = card.subtitle?.trim() || labels.subtitle
      const toneClass = card.color || card.backgroundImage ? '' : meta.tone
      const sizeClass =
        card.size === 'small' ? 'home-card--sm' : card.size === 'large' ? 'home-card--lg' : ''

      const wrap = document.createElement('div')
      wrap.className = 'hp-card-cell'
      const stack = document.createElement('div')
      stack.className = 'hp-card-stack'

      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = `home-card hp-card--editable ${toneClass} ${sizeClass}`.trim()
      btn.dataset.hpGi = String(gi)
      btn.title = 'Click to edit card'
      const vs = hpCardVisualStyle(card)
      Object.keys(vs).forEach((k) => {
        btn.style[k] = vs[k]
      })

      const iconSpan = document.createElement('span')
      iconSpan.className = 'home-card-icon'
      const rawIcon = String(card.icon || '').trim()
      const iconIsUrl =
        rawIcon &&
        (/^https?:\/\//i.test(rawIcon) || rawIcon.startsWith('/') || rawIcon.startsWith('data:'))
      if (pendingIcon[gi]) {
        const im = document.createElement('img')
        im.src = URL.createObjectURL(pendingIcon[gi])
        im.alt = ''
        im.className = 'home-card-icon-img'
        iconSpan.appendChild(im)
      } else if (iconIsUrl) {
        const im = document.createElement('img')
        im.src = rawIcon
        im.alt = ''
        im.className = 'home-card-icon-img'
        iconSpan.appendChild(im)
      } else {
        iconSpan.textContent = rawIcon || meta.icon
      }

      const copy = document.createElement('span')
      copy.className = 'home-card-copy'
      if (card.textColor) copy.style.color = card.textColor
      const strong = document.createElement('strong')
      strong.textContent = title
      const small = document.createElement('small')
      small.textContent = subtitle
      if (card.textColor) {
        small.style.color = card.textColor
        small.style.opacity = '0.88'
      }
      copy.appendChild(strong)
      copy.appendChild(small)

      btn.appendChild(iconSpan)
      btn.appendChild(copy)

      btn.addEventListener('click', (e) => {
        e.preventDefault()
        e.stopPropagation()
        openCardPopover(btn, gi)
      })

      stack.appendChild(btn)

      const openApp = document.createElement('a')
      openApp.className = 'hp-open-app-link'
      const qs =
        route === 'retrofit'
          ? 'adminEdit=1&section=retrofit&cms=retrofit'
          : `adminEdit=1&section=${encodeURIComponent(route)}`
      openApp.href = resolveMainAppIndexUrl(qs)
      openApp.target = '_blank'
      openApp.rel = 'noopener noreferrer'
      openApp.textContent = 'Open in app (same page · edit mode)'
      openApp.title =
        'Opens the public app with Admin role. Retrofit Guide includes the full visual CMS; other sections use the live app UI.'
      stack.appendChild(openApp)

      wrap.appendChild(stack)
      mirrorGrid.appendChild(wrap)
    })
  }

  const paintAll = () => {
    applyHeroMirror()
    syncShellBackground()
    paintMirrorCards()
  }

  previewRoleSel.value = previewRole
  previewRoleSel.addEventListener('change', () => {
    previewRole = previewRoleSel.value
    closePopover()
    paintMirrorCards()
  })

  root.querySelector('#hpAddCard').onclick = () => {
    const r0 = HOMEPAGE_CARD_ROUTE_OPTIONS[0][0]
    cardRows.push(
      hpNormalizeCard({
        id: r0,
        title: '',
        subtitle: '',
        route: r0,
        color: '#005f73',
        textColor: '',
        backgroundImage: '',
        icon: '',
        transparency: 1,
        size: 'medium',
        borderRadius: 0,
        shadow: true,
        enabled: true,
      }),
    )
    initialCardsSnapshot.push({})
    paintAll()
    const lastIdx = cardRows.length - 1
    const lastBtn = mirrorGrid.querySelector(`[data-hp-gi="${lastIdx}"]`)
    if (lastBtn) openCardPopover(lastBtn, lastIdx)
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    closePopover()

    const titleVal = draftTitle
    const subVal = draftSubtitle

    const nextCards = cardRows.map((c, i) => {
      const persisted = initialCardsSnapshot[i] || {}
      const bgUrl = String(c.backgroundImage || '')
      const iconUrl = String(c.icon || '')
      const backgroundImage = pendingBg[i]
        ? String(persisted.backgroundImage || '').trim()
        : bgUrl.startsWith('blob:')
          ? String(persisted.backgroundImage || '').trim()
          : bgUrl
      const icon = pendingIcon[i]
        ? String(persisted.icon || '').trim()
        : iconUrl.startsWith('blob:')
          ? String(persisted.icon || '').trim()
          : iconUrl
      return {
        id: c.id || c.route,
        title: c.title,
        subtitle: c.subtitle,
        route: c.route,
        color: c.color,
        textColor: c.textColor,
        backgroundImage,
        icon,
        transparency: c.transparency,
        size: c.size,
        borderRadius: c.borderRadius > 0 ? c.borderRadius : undefined,
        shadow: c.shadow,
        enabled: c.enabled,
      }
    })

    const config = {
      backgroundImage: cfg.backgroundImage || '',
      backgroundVideo: cfg.backgroundVideo || '',
      isVideoEnabled: draftVideoEnabled,
      colors: {
        primary: draftColors.primary,
        secondary: draftColors.secondary,
        text: draftColors.text,
      },
      text: { title: titleVal, subtitle: subVal },
      hero: { title: titleVal, subtitle: subVal },
      cards: nextCards,
    }

    const fd = new FormData()
    fd.append('config', JSON.stringify(config))
    if (stagedBackgroundImageFile) fd.append('backgroundImage', stagedBackgroundImageFile)
    if (stagedBackgroundVideoFile) fd.append('backgroundVideo', stagedBackgroundVideoFile)

    cardRows.forEach((_, index) => {
      if (pendingIcon[index]) fd.append(`cardIcon_${index}`, pendingIcon[index])
      if (pendingBg[index]) fd.append(`cardBackground_${index}`, pendingBg[index])
    })

    try {
      setButtonLoading(saveBtn, true)
      await apiForm('/api/admin/homepage-config', fd, 'POST')
      showToast('Homepage configuration saved.', 'success')
      try {
        const ch = new BroadcastChannel('r360-homepage')
        ch.postMessage({ type: 'updated' })
        ch.close()
      } catch {
        /* */
      }
      await renderHomepageConfigSection({
        sectionBody,
        api,
        apiForm,
        escapeHtml,
        showToast,
        setButtonLoading,
        setError,
        HOMEPAGE_CARD_ROUTE_OPTIONS,
      })
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Save failed', 'error')
    } finally {
      setButtonLoading(saveBtn, false)
    }
  })

  paintAll()
}
