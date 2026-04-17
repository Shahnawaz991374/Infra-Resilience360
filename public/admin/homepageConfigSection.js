/**
 * Visual homepage CMS: mirrors main app home grid + hero for live editing.
 * Depends on ./homepage-mirror.css (linked from index.html).
 */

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
  'Admin (Full Access)': [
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
  ],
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
  return {
    id: String(c?.id ?? c?.route ?? '').trim(),
    title: String(c?.title ?? ''),
    subtitle: String(c?.subtitle ?? ''),
    route: String(c?.route ?? ''),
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
    .filter(
      ({ card }) => card.enabled !== false && card.route && allowed.has(card.route),
    )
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
            <p class="muted hp-cms-lead">Preview uses the same card layout as the public app. Edits apply live in the mirror; <strong>Save</strong> publishes to MongoDB and S3.</p>
          </div>
          <div class="hp-cms-toolbar-actions">
            <label class="hp-inline"><span title="Filter which cards appear (matches role-based home in the app)">Preview as role</span>
              <select name="previewRole" id="hpPreviewRole">
                <option>Engineer / Planner</option>
                <option>Contractor / Builder</option>
                <option>Homeowner / Resident</option>
                <option selected>Admin (Full Access)</option>
              </select>
            </label>
            <button type="submit" class="hp-save-btn" id="hpSaveBtn">Save homepage</button>
          </div>
        </div>
      </div>

      <div class="hp-global-panel card panel-block">
        <h4 class="hp-section-title">Page background &amp; hero</h4>
        <div class="hp-global-grid">
          <div class="hp-global-col">
            <label><span title="Leave empty to use Urdu/English i18n in the app">Hero title</span>
              <input type="text" name="textTitle" autocomplete="off" class="hp-hero-input" placeholder="${escapeHtml(snap.heroTitle || '')}" /></label>
            <label><span>Hero subtitle</span>
              <input type="text" name="textSubtitle" autocomplete="off" class="hp-hero-input" placeholder="${escapeHtml(snap.heroSubtitle || '')}" /></label>
            <div class="hp-color-row">
              <label title="Gradient / theme"><span>Primary</span><input type="color" name="colorPrimary" /></label>
              <label><span>Secondary</span><input type="color" name="colorSecondary" /></label>
              <label title="Hero text"><span>Text</span><input type="color" name="colorText" /></label>
            </div>
          </div>
          <div class="hp-global-col">
            <label><span>Background image</span>
              <input type="file" name="fileBackgroundImage" accept="image/*" /></label>
            <p class="muted hp-mini" id="hpBgImageNote"></p>
            <div id="hpBgImageThumb" class="hp-media-thumb"></div>
            <label><span>Background video</span>
              <input type="file" name="fileBackgroundVideo" accept="video/*" /></label>
            <p class="muted hp-mini" id="hpBgVideoNote"></p>
            <div id="hpBgVideoThumb" class="hp-media-thumb"></div>
            <label class="switch-row hp-switch"><span>Use video background when URL is set</span>
              <input type="checkbox" name="isVideoEnabled" /></label>
          </div>
        </div>
      </div>

      <div class="hp-mirror-wrap card panel-block">
        <div class="hp-mirror-header">
          <h4>Live mirror</h4>
          <p class="muted">Same layout and classes as the portal (<code>.home-card-grid</code>, <code>.home-card</code>, tones).</p>
        </div>
        <div id="hpMirrorShell" class="hp-mirror-surface app-shell resilience-bg-shell home-shell">
          <video id="hpMirrorVideo" class="home-bg-video" style="display:none" muted playsinline loop autoplay></video>
          <header class="navbar home-navbar hp-mirror-navbar">
            <div class="brand hp-mirror-brand">
              <img src="/NDMA-logo.png" alt="" class="ndma-logo" />
              <div class="logo-badge">Resilience360°</div>
              <div class="hero-title-wrap">
                <h1 class="hero-title" id="hpMirrorHeroTitle">Hero</h1>
                <p class="hero-subtitle" id="hpMirrorHeroSub">Subtitle</p>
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

      <div class="hp-editors card panel-block">
        <h4 class="hp-section-title">Card editors</h4>
        <p class="muted" style="margin-top:0">Expand a card to edit fields. The mirror above updates live. <strong>Edit</strong> on a card jumps to its panel.</p>
        <div id="hpCardDetailsStack" class="hp-details-stack"></div>
        <button type="button" id="hpAddCard" class="secondary">Add card</button>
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
  const detailsStack = root.querySelector('#hpCardDetailsStack')

  form.querySelector('[name="isVideoEnabled"]').checked = Boolean(cfg.isVideoEnabled)
  form.querySelector('[name="colorPrimary"]').value = cfg.colors?.primary || '#005f73'
  form.querySelector('[name="colorSecondary"]').value = cfg.colors?.secondary || '#0a9396'
  form.querySelector('[name="colorText"]').value = cfg.colors?.text || '#0b1a2b'
  form.querySelector('[name="textTitle"]').value = cfg.text?.title ?? ''
  form.querySelector('[name="textSubtitle"]').value = cfg.text?.subtitle ?? ''

  const imgNote = root.querySelector('#hpBgImageNote')
  const vidNote = root.querySelector('#hpBgVideoNote')
  const imgThumb = root.querySelector('#hpBgImageThumb')
  const vidThumb = root.querySelector('#hpBgVideoThumb')

  const renderBgNotes = () => {
    imgNote.textContent = cfg.backgroundImage
      ? 'An image URL is saved. Upload a file to replace it on save.'
      : 'No background image in CMS.'
    vidNote.textContent = cfg.backgroundVideo
      ? 'A video URL is saved. Upload a file to replace it on save.'
      : 'No background video in CMS.'
    imgThumb.innerHTML = ''
    vidThumb.innerHTML = ''
    if (cfg.backgroundImage && !String(cfg.backgroundImage).startsWith('blob:')) {
      const im = document.createElement('img')
      im.src = cfg.backgroundImage
      im.alt = ''
      imgThumb.appendChild(im)
    }
    if (cfg.backgroundVideo) {
      const vd = document.createElement('video')
      vd.src = cfg.backgroundVideo
      vd.muted = true
      vd.controls = true
      vd.style.maxWidth = '100%'
      vidThumb.appendChild(vd)
    }
  }
  renderBgNotes()

  const pullFromPanel = (gi) => {
    const panel = detailsStack.querySelector(`[data-hp-panel="${gi}"]`)
    if (!panel) return
    const c = cardRows[gi]
    if (!c) return
    c.title = panel.querySelector('[data-hp-field="title"]')?.value ?? ''
    c.subtitle = panel.querySelector('[data-hp-field="subtitle"]')?.value ?? ''
    c.route = panel.querySelector('[data-hp-field="route"]')?.value ?? ''
    c.id = panel.querySelector('[data-hp-field="id"]')?.value?.trim() || c.route
    c.color = panel.querySelector('[data-hp-field="color"]')?.value ?? ''
    c.textColor = panel.querySelector('[data-hp-field="textColor"]')?.value ?? ''
    const tr = Number(panel.querySelector('[data-hp-field="transparency"]')?.value)
    c.transparency = Number.isFinite(tr) ? Math.min(1, Math.max(0, tr / 100)) : 1
    c.size = panel.querySelector('[data-hp-field="size"]')?.value || 'medium'
    const br = Number(panel.querySelector('[data-hp-field="borderRadius"]')?.value)
    c.borderRadius = Number.isFinite(br) && br > 0 ? Math.min(48, Math.round(br)) : 0
    c.shadow = panel.querySelector('[data-hp-field="shadow"]')?.checked ?? true
    c.enabled = panel.querySelector('[data-hp-field="enabled"]')?.checked ?? true
  }

  const syncHeroFromInputs = () => {
    const t =
      form.querySelector('[name="textTitle"]')?.value?.trim() ||
      cfg.hero?.title?.trim() ||
      snap.heroTitle ||
      'Hero title'
    const s =
      form.querySelector('[name="textSubtitle"]')?.value?.trim() ||
      cfg.hero?.subtitle?.trim() ||
      snap.heroSubtitle ||
      'Hero subtitle'
    const ct = form.querySelector('[name="colorText"]')?.value || '#0b1a2b'
    mirrorHeroTitle.textContent = t
    mirrorHeroSub.textContent = s
    mirrorHeroTitle.style.color = ct
    mirrorHeroSub.style.color = ct
  }

  const syncShellBackground = () => {
    const cp = form.querySelector('[name="colorPrimary"]')?.value || '#005f73'
    const cs = form.querySelector('[name="colorSecondary"]')?.value || '#0a9396'
    const useVid = form.querySelector('[name="isVideoEnabled"]')?.checked && String(cfg.backgroundVideo || '').trim()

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

  const buildDetailsPanel = (gi) => {
    const card = cardRows[gi]
    const wrap = document.createElement('details')
    wrap.className = 'hp-card-details'
    wrap.id = `hp-card-ed-${gi}`
    wrap.innerHTML = `
      <summary class="hp-card-summary">
        <span class="hp-card-summary-title">Card ${gi + 1}: <strong data-hp-sum-route></strong></span>
        <span class="muted hp-card-summary-hint" data-hp-sum-hint></span>
        <button type="button" class="secondary danger hp-remove-card" data-hp-remove="${gi}" title="Remove card">Remove</button>
      </summary>
      <div class="hp-card-panel" data-hp-panel="${gi}">
        <div class="hp-panel-section">
          <span class="hp-panel-label">Text</span>
          <label>Title <input type="text" data-hp-field="title" /></label>
          <label>Subtitle <input type="text" data-hp-field="subtitle" placeholder="Empty = i18n default" /></label>
          <label>Route <select data-hp-field="route">${routeOptionsHtml}</select></label>
          <label>Stable id <input type="text" data-hp-field="id" placeholder="optional" /></label>
        </div>
        <div class="hp-panel-section">
          <span class="hp-panel-label">Icon</span>
          <div class="hp-icon-preview" data-hp-icon-preview></div>
          <label>Upload icon (S3) <input type="file" data-hp-field="iconFile" accept="image/*" /></label>
          <button type="button" class="secondary" data-hp-clear-icon>Reset to default</button>
        </div>
        <div class="hp-panel-section">
          <span class="hp-panel-label">Colors &amp; card background</span>
          <label>Background color <input type="color" data-hp-field="color" /></label>
          <label title="Leave empty to use default portal styling">Text color (hex, optional)
            <input type="text" data-hp-field="textColor" placeholder="#ffffff or leave empty" /></label>
          <label>Background image <input type="file" data-hp-field="bgFile" accept="image/*" /></label>
          <p class="muted hp-mini" data-hp-bg-note></p>
        </div>
        <div class="hp-panel-section">
          <span class="hp-panel-label">Style</span>
          <label>Transparency <input type="range" min="0" max="100" data-hp-field="transparency" />
            <span data-hp-tr-label>100%</span></label>
          <label>Size <select data-hp-field="size">
            <option value="small">Small</option>
            <option value="medium">Medium</option>
            <option value="large">Large</option>
          </select></label>
          <label>Corner radius (px) <input type="number" min="0" max="48" data-hp-field="borderRadius" placeholder="default" /></label>
          <label class="switch-row"><span>Shadow</span><input type="checkbox" data-hp-field="shadow" /></label>
          <label class="switch-row"><span>Enabled</span><input type="checkbox" data-hp-field="enabled" /></label>
        </div>
      </div>
    `

    const panel = wrap.querySelector(`[data-hp-panel="${gi}"]`)
    panel.querySelector('[data-hp-field="title"]').value = card.title
    panel.querySelector('[data-hp-field="subtitle"]').value = card.subtitle
    panel.querySelector('[data-hp-field="route"]').value = card.route || HOMEPAGE_CARD_ROUTE_OPTIONS[0][0]
    panel.querySelector('[data-hp-field="id"]').value = card.id
    panel.querySelector('[data-hp-field="color"]').value = /^#/.test(card.color) ? card.color : '#005f73'
    panel.querySelector('[data-hp-field="textColor"]').value = card.textColor ? card.textColor : ''
    const pct = Math.round((card.transparency ?? 1) * 100)
    panel.querySelector('[data-hp-field="transparency"]').value = String(pct)
    panel.querySelector('[data-hp-tr-label]').textContent = `${pct}%`
    panel.querySelector('[data-hp-field="size"]').value = card.size || 'medium'
    panel.querySelector('[data-hp-field="borderRadius"]').value =
      card.borderRadius > 0 ? String(card.borderRadius) : ''
    panel.querySelector('[data-hp-field="shadow"]').checked = card.shadow !== false
    panel.querySelector('[data-hp-field="enabled"]').checked = card.enabled !== false

    const trInput = panel.querySelector('[data-hp-field="transparency"]')
    const trLabel = panel.querySelector('[data-hp-tr-label]')
    trInput.addEventListener('input', () => {
      trLabel.textContent = `${trInput.value}%`
      pullFromPanel(gi)
      paintMirrorCards()
    })

    panel.querySelectorAll('input, select').forEach((el) => {
      if (el === trInput) return
      if (el.matches('[data-hp-field="iconFile"], [data-hp-field="bgFile"]')) return
      el.addEventListener('input', () => {
        pullFromPanel(gi)
        paintMirrorCards()
        refreshSummary(gi)
      })
      el.addEventListener('change', () => {
        pullFromPanel(gi)
        paintMirrorCards()
        refreshSummary(gi)
      })
    })

    panel.querySelector('[data-hp-clear-icon]').onclick = () => {
      cardRows[gi].icon = ''
      delete pendingIcon[gi]
      paintMirrorCards()
      updateIconPreview(gi)
    }

    panel.querySelector('[data-hp-field="iconFile"]').addEventListener('change', (ev) => {
      const f = ev.target.files?.[0]
      if (f) {
        pendingIcon[gi] = f
        paintMirrorCards()
      }
      updateIconPreview(gi)
    })

    panel.querySelector('[data-hp-field="bgFile"]').addEventListener('change', (ev) => {
      const f = ev.target.files?.[0]
      if (f) {
        pendingBg[gi] = f
        const url = URL.createObjectURL(f)
        cardRows[gi].backgroundImage = url
        paintMirrorCards()
      }
    })

    wrap.addEventListener('toggle', () => {
      if (wrap.open) pullFromPanel(gi)
    })

    wrap.querySelector('[data-hp-remove]')?.addEventListener('click', (ev) => {
      ev.preventDefault()
      ev.stopPropagation()
      if (!window.confirm('Remove this card from the configuration?')) return
      pullFromPanel(gi)
      cardRows.splice(gi, 1)
      initialCardsSnapshot.splice(gi, 1)
      reindexPending(gi)
      rebuildDetailsStack()
      paintAll()
    })

    updateIconPreview(gi)
    updateBgNote(gi)
    refreshSummary(gi)
    return wrap
  }

  function updateBgNote(gi) {
    const panel = detailsStack.querySelector(`[data-hp-panel="${gi}"]`)
    const note = panel?.querySelector('[data-hp-bg-note]')
    if (!note) return
    const bg = String(cardRows[gi].backgroundImage || '').trim()
    note.textContent = pendingBg[gi]
      ? 'New image selected (uploads on save).'
      : bg
        ? `Saved URL: ${bg.length > 60 ? `${bg.slice(0, 60)}…` : bg}`
        : 'No card background image.'
  }

  function updateIconPreview(gi) {
    const panel = detailsStack.querySelector(`[data-hp-panel="${gi}"]`)
    const iconPrev = panel?.querySelector('[data-hp-icon-preview]')
    if (!iconPrev) return
    iconPrev.innerHTML = ''
    const icon = String(cardRows[gi].icon || '').trim()
    if (pendingIcon[gi]) {
      iconPrev.textContent = `Selected file: ${pendingIcon[gi].name}`
      return
    }
    if (/^https?:\/\//i.test(icon) || icon.startsWith('/') || icon.startsWith('/api/')) {
      const im = document.createElement('img')
      im.src = icon
      im.alt = ''
      iconPrev.appendChild(im)
    } else if (icon) {
      iconPrev.textContent = icon
    } else {
      iconPrev.textContent = '(default from route)'
    }
  }

  function refreshSummary(gi) {
    const el = detailsStack.querySelector(`#hp-card-ed-${gi}`)
    if (!el) return
    const c = cardRows[gi]
    el.querySelector('[data-hp-sum-route]').textContent = c.route || '—'
    el.querySelector('[data-hp-sum-hint]').textContent = c.enabled === false ? 'Disabled' : ''
  }

  const rebuildDetailsStack = () => {
    detailsStack.innerHTML = ''
    cardRows.forEach((_, gi) => {
      detailsStack.appendChild(buildDetailsPanel(gi))
    })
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
      btn.className = `home-card ${toneClass} ${sizeClass}`.trim()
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

      const editFab = document.createElement('button')
      editFab.type = 'button'
      editFab.className = 'hp-edit-fab'
      editFab.title = 'Scroll to editor'
      editFab.textContent = 'Edit'
      editFab.addEventListener('click', (e) => {
        e.stopPropagation()
        const target = root.querySelector(`#hp-card-ed-${gi}`)
        if (target) {
          target.open = true
          target.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
        }
      })

      btn.addEventListener('click', () => {
        const target = root.querySelector(`#hp-card-ed-${gi}`)
        if (target) {
          target.open = true
          target.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
        }
      })

      stack.appendChild(btn)
      stack.appendChild(editFab)
      wrap.appendChild(stack)
      mirrorGrid.appendChild(wrap)
    })
  }

  const paintAll = () => {
    syncHeroFromInputs()
    syncShellBackground()
    paintMirrorCards()
  }

  previewRoleSel.value = previewRole
  previewRoleSel.addEventListener('change', () => {
    previewRole = previewRoleSel.value
    paintMirrorCards()
  })

  form.querySelectorAll('.hp-hero-input, [name="colorPrimary"], [name="colorSecondary"], [name="colorText"]').forEach((el) => {
    el.addEventListener('input', () => {
      syncHeroFromInputs()
      syncShellBackground()
    })
  })
  form.querySelector('[name="isVideoEnabled"]').addEventListener('change', () => {
    syncShellBackground()
  })

  form.querySelector('[name="fileBackgroundImage"]')?.addEventListener('change', (ev) => {
    const f = ev.target.files?.[0]
    if (f) {
      const url = URL.createObjectURL(f)
      cfg = { ...cfg, backgroundImage: url }
      renderBgNotes()
      syncShellBackground()
    }
  })
  form.querySelector('[name="fileBackgroundVideo"]')?.addEventListener('change', (ev) => {
    const f = ev.target.files?.[0]
    if (f) {
      const url = URL.createObjectURL(f)
      cfg = { ...cfg, backgroundVideo: url }
      renderBgNotes()
      syncShellBackground()
    }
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
    rebuildDetailsStack()
    paintAll()
    const last = root.querySelector(`#hp-card-ed-${cardRows.length - 1}`)
    if (last) {
      last.open = true
      last.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    cardRows.forEach((_, gi) => pullFromPanel(gi))

    const titleVal = form.querySelector('[name="textTitle"]')?.value ?? ''
    const subVal = form.querySelector('[name="textSubtitle"]')?.value ?? ''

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
      isVideoEnabled: form.querySelector('[name="isVideoEnabled"]')?.checked ?? false,
      colors: {
        primary: form.querySelector('[name="colorPrimary"]')?.value,
        secondary: form.querySelector('[name="colorSecondary"]')?.value,
        text: form.querySelector('[name="colorText"]')?.value,
      },
      text: { title: titleVal, subtitle: subVal },
      hero: { title: titleVal, subtitle: subVal },
      cards: nextCards,
    }

    const fd = new FormData()
    fd.append('config', JSON.stringify(config))
    const fileBg = form.querySelector('[name="fileBackgroundImage"]')?.files?.[0]
    const fileVid = form.querySelector('[name="fileBackgroundVideo"]')?.files?.[0]
    if (fileBg) fd.append('backgroundImage', fileBg)
    if (fileVid) fd.append('backgroundVideo', fileVid)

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

  rebuildDetailsStack()
  paintAll()
}
