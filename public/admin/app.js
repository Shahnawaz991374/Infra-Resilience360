import { showToast, setButtonLoading, runWithFeedback } from './ui.js'

const state = {
  session: null,
  hubs: [],
  entries: [],
  codes: [],
  manifest: null,
  activeSection: null,
}

const SECTION_DEFS = [
  {
    id: 'material-hubs',
    title: 'Material Hubs',
    subtitle: 'Inventory entries · live hubs database',
    icon: '🏗️',
    contentKey: 'materialhubs',
    mode: 'inventory',
  },
  {
    id: 'building-codes',
    title: 'Building Codes',
    subtitle: 'PDF library · Green Building Codes',
    icon: '🏛️',
    contentKey: 'pgbc',
    mode: 'codes',
  },
  {
    id: 'best-practices',
    title: 'Best Practices',
    subtitle: 'Images, documents & media',
    icon: '📘',
    contentKey: 'bestpractices',
    mode: 'manifest',
  },
  {
    id: 'infra-models',
    title: 'Resilience Infra Models',
    subtitle: 'Model image · PDF · official video',
    icon: '🧱',
    contentKey: 'inframodels',
    mode: 'infra',
  },
  {
    id: 'learn-train',
    title: 'Learn & Train',
    subtitle: 'Training videos',
    icon: '📚',
    contentKey: 'learn',
    mode: 'learn',
  },
  {
    id: 'disaster-dashboard',
    title: 'Disaster Dashboard',
    subtitle: 'Per-hazard image · video · audio',
    icon: '🚨',
    contentKey: 'disasterdashboard',
    mode: 'disaster',
  },
  {
    id: 'homepage-config',
    title: 'Homepage Configuration',
    subtitle: 'Background, colors, hero text, home cards',
    icon: '🏠',
    mode: 'homepage',
  },
]

/** Routes must match `SectionKey` values in the main app home grid. */
const HOMEPAGE_CARD_ROUTE_OPTIONS = [
  ['bestPractices', 'Best Practices'],
  ['riskMaps', 'Risk Maps'],
  ['designToolkit', 'Design Toolkit'],
  ['infraModels', 'Infra Models'],
  ['disasterDashboard', 'Disaster Dashboard'],
  ['materialHubs', 'Material Hubs'],
  ['pgbc', 'Building Codes (PGBC)'],
  ['readiness', 'Readiness'],
  ['retrofit', 'Retrofit'],
  ['smartConstruction', 'Smart Construction'],
  ['learn', 'Learn & Train'],
]

const escapeHtml = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/"/g, '&quot;')

const renderHomepageSection = async () => {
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

  const normalizeCard = (c) => ({
    id: String(c?.id ?? c?.route ?? '').trim(),
    title: String(c?.title ?? ''),
    route: String(c?.route ?? ''),
    color: String(c?.color ?? ''),
    icon: String(c?.icon ?? ''),
    transparency:
      typeof c?.transparency === 'number' && Number.isFinite(c.transparency) ? c.transparency : 1,
    enabled: c?.enabled !== false,
  })

  let cardRows = Array.isArray(cfg.cards) ? cfg.cards.map((c) => normalizeCard(c)) : []

  const wrap = document.createElement('div')
  wrap.className = 'homepage-config-wrap'
  wrap.innerHTML = `
    <div class="card panel-block homepage-config-block">
      <h3>Live preview</h3>
      <p class="muted">Updates as you edit (unsaved changes).</p>
      <div id="hpLivePreview" class="hp-live-preview" style="border:1px solid var(--border,#ccc);border-radius:12px;overflow:hidden;min-height:180px;position:relative;background:#0f172a">
        <div id="hpPrevBg" style="position:absolute;inset:0;background-size:cover;background-position:center;opacity:0.9"></div>
        <div style="position:relative;z-index:1;padding:16px;color:#fff">
          <h4 id="hpPrevHeroTitle" style="margin:0 0 8px;font-size:1.25rem"></h4>
          <p id="hpPrevHeroSub" style="margin:0 0 12px;font-size:0.9rem;opacity:0.95"></p>
          <div id="hpPrevCards" style="display:flex;flex-wrap:wrap;gap:8px"></div>
        </div>
      </div>
    </div>
    <div class="card panel-block homepage-config-block">
    <form id="homepageConfigForm" class="homepage-config-form">
      <h3>Homepage CMS</h3>
      <p class="muted">All values are stored in MongoDB. Uploads go to S3. Clear hero fields to use Urdu/English i18n in the app for that slot (when empty).</p>
      <fieldset>
        <legend>Background</legend>
        <label><span>Background image</span><input type="file" name="fileBackgroundImage" accept="image/*" /></label>
        <p class="muted" id="hpCurrentImage"></p>
        <div id="hpBgImgPreview" style="margin:8px 0"></div>
        <label><span>Background video</span><input type="file" name="fileBackgroundVideo" accept="video/*" /></label>
        <p class="muted" id="hpCurrentVideo"></p>
        <div id="hpBgVidPreview" style="margin:8px 0;max-width:480px"></div>
        <label class="switch-row"><span>Use video background when a video URL is available</span><input type="checkbox" name="isVideoEnabled" /></label>
      </fieldset>
      <fieldset>
        <legend>Colors</legend>
        <label><span>Primary</span><input type="color" name="colorPrimary" data-hp-preview /></label>
        <label><span>Secondary</span><input type="color" name="colorSecondary" data-hp-preview /></label>
        <label><span>Text</span><input type="color" name="colorText" data-hp-preview /></label>
      </fieldset>
      <fieldset>
        <legend>Hero</legend>
        <label><span>Title</span><input type="text" name="textTitle" autocomplete="off" data-hp-preview /></label>
        <label><span>Subtitle</span><input type="text" name="textSubtitle" autocomplete="off" data-hp-preview /></label>
      </fieldset>
      <fieldset>
        <legend>Home cards</legend>
        <p class="muted">Route controls navigation; transparency applies to solid hex card colors in the app.</p>
        <div id="homepageCardsList" class="homepage-cards-list"></div>
        <button type="button" id="homepageAddCard" class="secondary">Add card</button>
      </fieldset>
      <div class="actions">
        <button type="submit">Save homepage</button>
      </div>
    </form>
    </div>
  `
  sectionBody.innerHTML = ''
  sectionBody.appendChild(wrap)

  const form = wrap.querySelector('#homepageConfigForm')
  const cardsList = wrap.querySelector('#homepageCardsList')
  const imgLink = wrap.querySelector('#hpCurrentImage')
  const vidLink = wrap.querySelector('#hpCurrentVideo')

  form.querySelector('[name="isVideoEnabled"]').checked = Boolean(cfg.isVideoEnabled)
  form.querySelector('[name="colorPrimary"]').value = cfg.colors?.primary || '#005f73'
  form.querySelector('[name="colorSecondary"]').value = cfg.colors?.secondary || '#0a9396'
  form.querySelector('[name="colorText"]').value = cfg.colors?.text || '#0b1a2b'
  form.querySelector('[name="textTitle"]').value = cfg.text?.title ?? ''
  form.querySelector('[name="textSubtitle"]').value = cfg.text?.subtitle ?? ''
  const snap = cfg.staticSnapshot || {}
  const titleEl = form.querySelector('[name="textTitle"]')
  const subEl = form.querySelector('[name="textSubtitle"]')
  if (titleEl) titleEl.placeholder = snap.heroTitle || ''
  if (subEl) subEl.placeholder = snap.heroSubtitle || ''

  if (cfg.backgroundImage) {
    const a = document.createElement('a')
    a.href = cfg.backgroundImage
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    a.textContent = 'Open current image URL'
    imgLink.appendChild(document.createTextNode('Current image: '))
    imgLink.appendChild(a)
  } else {
    imgLink.textContent = 'No background image set.'
  }
  const bgImgPrev = wrap.querySelector('#hpBgImgPreview')
  if (cfg.backgroundImage && !String(cfg.backgroundImage).startsWith('blob:')) {
    const im = document.createElement('img')
    im.src = cfg.backgroundImage
    im.alt = ''
    im.style.maxHeight = '120px'
    im.style.borderRadius = '8px'
    bgImgPrev.appendChild(im)
  }
  if (cfg.backgroundVideo) {
    const a = document.createElement('a')
    a.href = cfg.backgroundVideo
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    a.textContent = 'Open current video URL'
    vidLink.appendChild(document.createTextNode('Current video: '))
    vidLink.appendChild(a)
    const vd = document.createElement('video')
    vd.src = cfg.backgroundVideo
    vd.muted = true
    vd.controls = true
    vd.style.width = '100%'
    vd.style.borderRadius = '8px'
    wrap.querySelector('#hpBgVidPreview').appendChild(vd)
  } else {
    vidLink.textContent = 'No background video set.'
  }

  const routeOptionsHtml = HOMEPAGE_CARD_ROUTE_OPTIONS.map(
    ([value, label]) => `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`,
  ).join('')

  const updateLivePreview = () => {
    const heroT =
      form.querySelector('[name="textTitle"]')?.value?.trim() ||
      cfg.hero?.title?.trim() ||
      snap.heroTitle ||
      'Hero title'
    const heroS =
      form.querySelector('[name="textSubtitle"]')?.value?.trim() ||
      cfg.hero?.subtitle?.trim() ||
      snap.heroSubtitle ||
      'Hero subtitle'
    const cp = form.querySelector('[name="colorPrimary"]')?.value || '#005f73'
    const cs = form.querySelector('[name="colorSecondary"]')?.value || '#0a9396'
    const ct = form.querySelector('[name="colorText"]')?.value || '#ffffff'
    wrap.querySelector('#hpPrevHeroTitle').textContent = heroT
    wrap.querySelector('#hpPrevHeroSub').textContent = heroS
    wrap.querySelector('#hpPrevHeroTitle').style.color = ct
    wrap.querySelector('#hpPrevHeroSub').style.color = ct
    const bgEl = wrap.querySelector('#hpPrevBg')
    bgEl.style.backgroundImage = `linear-gradient(135deg, ${cp}55, ${cs}88), linear-gradient(180deg, rgba(0,0,0,0.5), rgba(0,0,0,0.3))`

    const cardHost = wrap.querySelector('#hpPrevCards')
    cardHost.innerHTML = ''
    const rows = cardsList.querySelectorAll('.homepage-card-row')
    rows.forEach((row) => {
      if (row.querySelector('[data-field="enabled"]') && !row.querySelector('[data-field="enabled"]').checked)
        return
      const t = row.querySelector('[data-field="title"]')?.value?.trim() || 'Card'
      const col = row.querySelector('[data-field="color"]')?.value || '#005f73'
      const tr = (Number(row.querySelector('[data-field="transparency"]')?.value) || 100) / 100
      const chip = document.createElement('span')
      chip.textContent = t
      chip.style.padding = '6px 10px'
      chip.style.borderRadius = '8px'
      chip.style.fontSize = '12px'
      chip.style.background = col
      chip.style.opacity = String(Math.max(0.35, tr))
      chip.style.color = '#fff'
      cardHost.appendChild(chip)
    })
  }

  const renderCardRows = () => {
    cardsList.innerHTML = ''
    cardRows.forEach((card, index) => {
      const row = document.createElement('div')
      row.className = 'homepage-card-row'
      const pct = Math.round((card.transparency ?? 1) * 100)
      row.innerHTML = `
        <label><span>Id</span><input type="text" data-field="id" value="${escapeHtml(card.id)}" placeholder="stable key" /></label>
        <label><span>Title</span><input type="text" data-field="title" value="${escapeHtml(card.title)}" data-hp-preview /></label>
        <label><span>Route</span><select data-field="route" data-hp-preview>${routeOptionsHtml}</select></label>
        <label><span>Card color (hex)</span><input type="color" data-field="color" value="${escapeHtml(/^#/.test(card.color) ? card.color : '#005f73')}" data-hp-preview /></label>
        <label><span>Transparency</span><input type="range" min="0" max="100" data-field="transparency" value="${pct}" /> <span class="muted" data-transparency-label>${pct}%</span></label>
        <label class="switch-row"><span>Enabled</span><input type="checkbox" data-field="enabled" data-hp-preview /></label>
        <label><span>Replace icon (upload)</span><input type="file" data-field="iconFile" accept="image/*" /></label>
        <p class="muted hp-card-icon-note" data-icon-note="${index}"></p>
        <div class="media-actions" style="gap:8px">
          <button type="button" class="secondary" data-clear-icon="${index}">Remove custom icon</button>
          <button type="button" class="secondary danger" data-remove="${index}">Remove card</button>
        </div>
      `
      row.querySelector('[data-field="route"]').value = card.route || HOMEPAGE_CARD_ROUTE_OPTIONS[0][0]
      row.querySelector('[data-field="enabled"]').checked = card.enabled !== false
      const trInput = row.querySelector('[data-field="transparency"]')
      const trLabel = row.querySelector('[data-transparency-label]')
      trInput.addEventListener('input', () => {
        trLabel.textContent = `${trInput.value}%`
        updateLivePreview()
      })
      const note = row.querySelector('[data-icon-note]')
      const icon = String(card.icon || '').trim()
      if (/^https?:\/\//i.test(icon) || icon.startsWith('/') || icon.startsWith('/api/')) {
        note.innerHTML = ''
        note.appendChild(document.createTextNode('Custom icon: '))
        const im = document.createElement('img')
        im.src = icon
        im.alt = ''
        im.style.height = '36px'
        im.style.verticalAlign = 'middle'
        im.style.borderRadius = '6px'
        note.appendChild(im)
        const a = document.createElement('a')
        a.href = icon
        a.target = '_blank'
        a.rel = 'noreferrer'
        a.textContent = ' Open'
        note.appendChild(a)
      } else if (icon) {
        note.textContent = `Default-style icon (emoji/text): ${icon}`
      } else {
        note.textContent = 'Default icon from app route'
      }
      row.querySelectorAll('[data-hp-preview]').forEach((el) => el.addEventListener('input', updateLivePreview))
      row.querySelectorAll('[data-hp-preview]').forEach((el) => el.addEventListener('change', updateLivePreview))
      cardsList.appendChild(row)
    })
    updateLivePreview()
  }

  renderCardRows()

  form.querySelectorAll('[data-hp-preview]').forEach((el) => {
    el.addEventListener('input', updateLivePreview)
    el.addEventListener('change', updateLivePreview)
  })
  updateLivePreview()

  wrap.querySelector('#homepageAddCard').onclick = () => {
    const r0 = HOMEPAGE_CARD_ROUTE_OPTIONS[0][0]
    cardRows.push({
      id: r0,
      title: '',
      route: r0,
      color: '#005f73',
      icon: '',
      transparency: 1,
      enabled: true,
    })
    renderCardRows()
  }

  cardsList.addEventListener('click', (ev) => {
    const clearBtn = ev.target.closest('[data-clear-icon]')
    if (clearBtn) {
      const i = Number(clearBtn.getAttribute('data-clear-icon'))
      if (!Number.isNaN(i) && cardRows[i]) {
        cardRows[i].icon = ''
        renderCardRows()
      }
      return
    }
    const btn = ev.target.closest('[data-remove]')
    if (!btn) return
    const i = Number(btn.getAttribute('data-remove'))
    if (Number.isNaN(i)) return
    cardRows.splice(i, 1)
    renderCardRows()
  })

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    const submitBtn = form.querySelector('button[type="submit"]')
    const rows = cardsList.querySelectorAll('.homepage-card-row')
    const nextCards = []
    rows.forEach((row, index) => {
      const id = row.querySelector('[data-field="id"]')?.value?.trim() ?? ''
      const title = row.querySelector('[data-field="title"]')?.value?.trim() ?? ''
      const route = row.querySelector('[data-field="route"]')?.value ?? ''
      const color = row.querySelector('[data-field="color"]')?.value ?? ''
      const enabled = row.querySelector('[data-field="enabled"]')?.checked ?? true
      const trRaw = Number(row.querySelector('[data-field="transparency"]')?.value)
      const transparency = Number.isFinite(trRaw) ? Math.min(1, Math.max(0, trRaw / 100)) : 1
      const prevIcon = cardRows[index]?.icon ?? ''
      nextCards.push({
        id: id || route,
        title,
        route,
        color,
        icon: prevIcon,
        transparency,
        enabled,
      })
    })

    const titleVal = form.querySelector('[name="textTitle"]')?.value ?? ''
    const subVal = form.querySelector('[name="textSubtitle"]')?.value ?? ''

    const config = {
      backgroundImage: cfg.backgroundImage || '',
      backgroundVideo: cfg.backgroundVideo || '',
      isVideoEnabled: form.querySelector('[name="isVideoEnabled"]')?.checked ?? false,
      colors: {
        primary: form.querySelector('[name="colorPrimary"]')?.value,
        secondary: form.querySelector('[name="colorSecondary"]')?.value,
        text: form.querySelector('[name="colorText"]')?.value,
      },
      text: {
        title: titleVal,
        subtitle: subVal,
      },
      hero: {
        title: titleVal,
        subtitle: subVal,
      },
      cards: nextCards.map((c) => ({ ...c, icon: c.icon })),
    }

    const fd = new FormData()
    fd.append('config', JSON.stringify(config))
    const fileBg = form.querySelector('[name="fileBackgroundImage"]')?.files?.[0]
    const fileVid = form.querySelector('[name="fileBackgroundVideo"]')?.files?.[0]
    if (fileBg) fd.append('backgroundImage', fileBg)
    if (fileVid) fd.append('backgroundVideo', fileVid)
    rows.forEach((row, index) => {
      const iconFile = row.querySelector('[data-field="iconFile"]')?.files?.[0]
      if (iconFile) fd.append(`cardIcon_${index}`, iconFile)
    })

    try {
      setButtonLoading(submitBtn, true)
      await apiForm('/api/admin/homepage-config', fd, 'POST')
      showToast('Homepage configuration saved.', 'success')
      await renderHomepageSection()
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Save failed', 'error')
    } finally {
      setButtonLoading(submitBtn, false)
    }
  })
}

const DISASTER_TYPES = [
  { id: 'flood', label: 'Flood' },
  { id: 'earthquake', label: 'Earthquake' },
  { id: 'cyclone', label: 'Cyclone / Storm' },
  { id: 'storm-cyclone', label: 'Storm Cyclone' },
  { id: 'heatwave', label: 'Heatwave' },
  { id: 'cold-wave', label: 'Cold wave' },
  { id: 'landslide', label: 'Landslide' },
  { id: 'smog', label: 'Smog' },
  { id: 'urban-fire', label: 'Urban fire' },
  { id: 'crop-fire', label: 'Crop Fire' },
  { id: 'loadshedding', label: 'Loadshedding' },
  { id: 'load-shedding', label: 'Load shedding' },
  { id: 'portal', label: 'Portal home background' },
]

const panelError = document.getElementById('panelError')
const sessionInfo = document.getElementById('sessionInfo')
const editorDialog = document.getElementById('editorDialog')
const editorForm = document.getElementById('editorForm')
const homeView = document.getElementById('homeView')
const sectionView = document.getElementById('sectionView')
const sectionTitle = document.getElementById('sectionTitle')
const sectionSubtitle = document.getElementById('sectionSubtitle')
const sectionBody = document.getElementById('sectionBody')
const dashboardCards = document.getElementById('dashboardCards')

const jsonHeaders = () => ({
  'Content-Type': 'application/json',
})

const api = async (url, options = {}) => {
  const res = await fetch(url, {
    ...options,
    headers: {
      ...jsonHeaders(),
      ...(options.headers || {}),
    },
    cache: 'no-store',
  })
  const payload = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(payload.error || `Request failed: ${res.status}`)
  }
  return payload
}

const apiForm = async (url, formData, method = 'POST') => {
  const res = await fetch(url, {
    method,
    headers: {},
    body: formData,
    cache: 'no-store',
  })
  const payload = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(payload.error || `Request failed: ${res.status}`)
  }
  return payload
}

const fetchContentManifest = async (sectionKey) => {
  const enc = encodeURIComponent(sectionKey)
  if (sectionKey === 'disasterdashboard') {
    try {
      return await api('/api/disaster-dashboard')
    } catch {
      /* fall through */
    }
  }
  try {
    return await api(`/content/${enc}`)
  } catch {
    return await api(`/api/content/${enc}`)
  }
}

const deleteManifestAsset = async (sectionKey, assetId) => {
  void sectionKey
  await api(`/api/admin/delete/${encodeURIComponent(assetId)}`, {
    method: 'DELETE',
  })
}

const uploadManifestFile = async (sectionKey, { file, kind, targetId, title }) => {
  const fd = new FormData()
  fd.append('file', file)
  fd.append('section', sectionKey)
  fd.append('folder', String(targetId || 'general').trim())
  fd.append(
    'type',
    kind === 'audio' ? 'audio' : kind === 'image' ? 'image' : kind === 'video' ? 'video' : 'video',
  )
  fd.append('title', title || '')
  fd.append('targetId', String(targetId || '').trim())
  await apiForm('/api/admin/upload', fd, 'POST')
}

const openEditor = ({ title, fields, onSubmit }) => {
  editorForm.innerHTML = ''

  const heading = document.createElement('h4')
  heading.textContent = title
  editorForm.appendChild(heading)

  fields.forEach((field) => {
    const label = document.createElement('label')
    const caption = document.createElement('span')
    caption.textContent = field.label
    const input =
      field.type === 'textarea'
        ? document.createElement('textarea')
        : field.type === 'select'
          ? document.createElement('select')
          : document.createElement('input')

    if (field.type && field.type !== 'textarea' && field.type !== 'select') input.type = field.type
    input.name = field.name
    if (field.type === 'select') {
      const options = Array.isArray(field.options) ? field.options : []
      options.forEach((option) => {
        const optionEl = document.createElement('option')
        optionEl.value = option.value
        optionEl.textContent = option.label
        if (String(option.value) === String(field.value ?? '')) {
          optionEl.selected = true
        }
        input.appendChild(optionEl)
      })
    } else if (field.type !== 'file') {
      input.value = field.value ?? ''
    }
    if (field.required) input.required = true
    if (field.disabled) input.disabled = true
    label.appendChild(caption)
    label.appendChild(input)
    editorForm.appendChild(label)
  })

  const actions = document.createElement('div')
  actions.className = 'actions'
  actions.innerHTML = '<button type="button" class="secondary" data-close="1">Cancel</button><button type="submit">Save</button>'
  editorForm.appendChild(actions)

  const submitBtn = actions.querySelector('button[type="submit"]')

  editorForm.onsubmit = async (event) => {
    event.preventDefault()
    try {
      setButtonLoading(submitBtn, true)
      const formData = new FormData(editorForm)
      const values = Object.fromEntries(formData.entries())
      await onSubmit(values)
      showToast('Action completed successfully', 'success')
      editorDialog.close()
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Something went wrong', 'error')
    } finally {
      setButtonLoading(submitBtn, false)
    }
  }

  actions.querySelector('[data-close="1"]').onclick = () => editorDialog.close()
  editorDialog.showModal()
}

const setError = (message) => {
  if (panelError) panelError.textContent = message || ''
}

const showHome = () => {
  if (homeView) homeView.classList.remove('hidden')
  if (sectionView) sectionView.classList.add('hidden')
  state.activeSection = null
  if (location.hash) {
    history.replaceState(null, '', `${location.pathname}${location.search}`)
  }
}

const revealSectionChrome = (def) => {
  if (homeView) homeView.classList.add('hidden')
  if (sectionView) sectionView.classList.remove('hidden')
  state.activeSection = def
  sectionTitle.textContent = def.title
  sectionSubtitle.textContent = def.subtitle
}

const refreshInventory = async () => {
  const hubsPayload = await api('/api/admin/material-hubs')
  state.hubs = Array.isArray(hubsPayload.hubs) ? hubsPayload.hubs : []
  state.entries = Array.isArray(hubsPayload.entries) ? hubsPayload.entries : []
}

const refreshCodes = async () => {
  const payload = await api('/api/admin/green-codes')
  state.codes = Array.isArray(payload.codes) ? payload.codes : []
}

const renderInventorySection = async () => {
  sectionBody.innerHTML = '<div class="loading-inline">Loading inventory…</div>'
  await refreshInventory()
  const wrap = document.createElement('div')
  wrap.className = 'card panel-block'
  wrap.innerHTML = `
    <div class="panel-head">
      <h3>Inventory items</h3>
      <button type="button" id="invAddBtn">Add item</button>
    </div>
    <div class="inventory-table-wrap">
      <table>
        <thead>
          <tr>
            <th>Hub</th>
            <th>Material</th>
            <th>Closing qty</th>
            <th>Unit</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody id="invTableBody"></tbody>
      </table>
    </div>
  `
  sectionBody.innerHTML = ''
  sectionBody.appendChild(wrap)

  const tbody = wrap.querySelector('#invTableBody')
  state.entries
    .slice()
    .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')))
    .forEach((entry) => {
      const hub = state.hubs.find((h) => h.id === entry.hub_id)
      const tr = document.createElement('tr')
      tr.innerHTML = `
        <td class="cell-clip">${hub?.name || entry.hub_id || ''}</td>
        <td class="cell-clip">${entry.name || ''}</td>
        <td>${entry.closing ?? 0}</td>
        <td>${entry.unit || ''}</td>
        <td class="cell-actions">
          <div class="row-actions">
            <button type="button" data-edit="${entry.id}">Edit</button>
            <button type="button" class="secondary danger" data-del="${entry.id}">Delete</button>
          </div>
        </td>
      `
      tbody.appendChild(tr)
    })

  wrap.querySelector('#invAddBtn').onclick = () => {
    openEditor({
      title: 'Add inventory item',
      fields: [
        {
          name: 'hub_id',
          label: 'Hub',
          type: 'select',
          required: true,
          options: state.hubs.map((h) => ({ value: h.id, label: h.name })),
          value: state.hubs[0]?.id || '',
        },
        { name: 'name', label: 'Material name', required: true },
        { name: 'unit', label: 'Unit', value: 'units' },
        { name: 'opening', label: 'Opening', type: 'number', value: '0' },
        { name: 'received', label: 'Received', type: 'number', value: '0' },
        { name: 'issued', label: 'Issued', type: 'number', value: '0' },
        { name: 'damaged', label: 'Damaged', type: 'number', value: '0' },
      ],
      onSubmit: async (values) => {
        await api('/api/admin/material-hubs/entries', {
          method: 'POST',
          body: JSON.stringify(values),
        })
        await renderInventorySection()
      },
    })
  }

  wrap.querySelectorAll('[data-edit]').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.getAttribute('data-edit')
      const entry = state.entries.find((e) => e.id === id)
      if (!entry) return
      openEditor({
        title: 'Update inventory',
        fields: [
          {
            name: 'hub_id',
            label: 'Hub',
            type: 'select',
            required: true,
            value: entry.hub_id,
            options: state.hubs.map((h) => ({ value: h.id, label: h.name })),
          },
          { name: 'name', label: 'Material name', required: true, value: entry.name || '' },
          { name: 'unit', label: 'Unit', value: entry.unit || 'units' },
          { name: 'opening', label: 'Opening', type: 'number', value: String(entry.opening ?? 0) },
          { name: 'received', label: 'Received', type: 'number', value: String(entry.received ?? 0) },
          { name: 'issued', label: 'Issued', type: 'number', value: String(entry.issued ?? 0) },
          { name: 'damaged', label: 'Damaged', type: 'number', value: String(entry.damaged ?? 0) },
        ],
        onSubmit: async (values) => {
          await api(`/api/admin/material-hubs/entries/${id}`, {
            method: 'PATCH',
            body: JSON.stringify({ ...values, hub_id: values.hub_id }),
          })
          await renderInventorySection()
        },
      })
    }
  })

  wrap.querySelectorAll('[data-del]').forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.getAttribute('data-del')
      if (!id || !window.confirm('Delete this inventory row?')) return
      await runWithFeedback(
        btn,
        async () => {
          await api(`/api/admin/material-hubs/entries/${id}`, { method: 'DELETE' })
          await renderInventorySection()
        },
        { successMessage: 'Inventory item deleted successfully' },
      )
    }
  })
}

const pdfOpenHref = (code) => {
  const p = code.pdfPath || ''
  if (!p) return ''
  if (p.startsWith('http') || p.startsWith('/api/')) return p
  return `/pgbc/${p}`
}

const renderCodesSection = async () => {
  sectionBody.innerHTML = '<div class="loading-inline">Loading PDFs…</div>'
  await refreshCodes()
  const wrap = document.createElement('div')
  wrap.className = 'card panel-block'
  wrap.innerHTML = `
    <div class="panel-head">
      <h3>Uploaded codes</h3>
      <button type="button" id="uploadPdfBtn" class="secondary">Upload PDF</button>
    </div>
    <div id="codesGrid" class="codes-grid"></div>
  `
  sectionBody.innerHTML = ''
  sectionBody.appendChild(wrap)

  const grid = wrap.querySelector('#codesGrid')
  state.codes.forEach((code) => {
    const card = document.createElement('article')
    card.className = 'code-card'
    const href = pdfOpenHref(code)
    card.innerHTML = `
      <div class="code-card-preview">📄</div>
      <strong>${code.title || 'Untitled'}</strong>
      <div class="media-actions">
        ${href ? `<a class="secondary" href="${href}" target="_blank" rel="noreferrer">Preview</a>` : ''}
        <button type="button" class="secondary" data-edit="${code.id}">Edit</button>
        <button type="button" class="danger" data-del="${code.id}">Delete</button>
      </div>
    `
    grid.appendChild(card)
  })

  wrap.querySelector('#uploadPdfBtn').onclick = () => {
    openEditor({
      title: 'Upload building code (PDF)',
      fields: [
        { name: 'title', label: 'Title', required: true },
        { name: 'codeKey', label: 'Code key' },
        { name: 'category', label: 'Category', value: 'General' },
        { name: 'year', label: 'Year', type: 'number' },
        { name: 'active', label: 'Active (true/false)', value: 'true' },
        { name: 'notes', label: 'Notes', type: 'textarea' },
        { name: 'file', label: 'PDF file', type: 'file', required: true },
      ],
      onSubmit: async () => {
        const fileInput = editorForm.querySelector('input[name="file"]')
        const file = fileInput?.files?.[0]
        if (!file) throw new Error('Choose a PDF file.')
        const fd = new FormData(editorForm)
        await apiForm('/api/admin/green-codes/upload', fd, 'POST')
        await renderCodesSection()
      },
    })
  }

  wrap.querySelectorAll('[data-edit]').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.getAttribute('data-edit')
      const record = state.codes.find((c) => c.id === id)
      if (!record) return
      openEditor({
        title: 'Edit code metadata',
        fields: [
          { name: 'title', label: 'Title', value: record.title, required: true },
          { name: 'codeKey', label: 'Code key', value: record.codeKey || '' },
          { name: 'category', label: 'Category', value: record.category || '' },
          { name: 'year', label: 'Year', type: 'number', value: record.year || '' },
          { name: 'active', label: 'Active (true/false)', value: String(Boolean(record.active)) },
          { name: 'notes', label: 'Notes', type: 'textarea', value: record.notes || '' },
        ],
        onSubmit: async (values) => {
          await api(`/api/admin/green-codes/${id}`, {
            method: 'PATCH',
            body: JSON.stringify({
              ...values,
              year: values.year ? Number(values.year) : null,
              active: String(values.active).toLowerCase() === 'true',
            }),
          })
          await renderCodesSection()
        },
      })
    }
  })

  wrap.querySelectorAll('[data-del]').forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.getAttribute('data-del')
      if (!id || !window.confirm('Delete this PDF record?')) return
      await runWithFeedback(
        btn,
        async () => {
          await api(`/api/admin/green-codes/${id}`, { method: 'DELETE' })
          await renderCodesSection()
        },
        { successMessage: 'Building code deleted successfully' },
      )
    }
  })
}

const mediaItem = (item, bucketLabel) => {
  const url = item.url || ''
  const isVideo = bucketLabel === 'video' || /\.mp4(\?|$)/i.test(url)
  const isImg = bucketLabel === 'image' || /\.(png|jpg|jpeg|webp)(\?|$)/i.test(url)
  const isAudio = bucketLabel === 'audio' || /\.(m4a|mp3|aac|wav|ogg)(\?|$)/i.test(url)
  const thumb = isImg
    ? `<img src="${url}" alt="" loading="lazy" />`
    : isVideo
      ? `<video src="${url}" muted playsinline preload="metadata"></video>`
      : isAudio
        ? `<div class="placeholder" aria-hidden="true">🔊</div>`
        : `<div class="placeholder">📄</div>`
  return `
    <article class="media-card" data-asset="${item.assetId || item.id}">
      <div class="media-thumb">${thumb}</div>
      <div class="media-meta">
        <strong>${item.title || item.id || 'Item'}</strong>
        <div class="media-actions">
          ${url ? `<a class="secondary" href="${url}" target="_blank" rel="noreferrer">Open</a>` : ''}
          <button type="button" class="danger" data-del="${item.assetId || item.id}">Delete</button>
        </div>
      </div>
    </article>
  `
}

const attachDeleteHandlers = (root, sectionKey, reload) => {
  root.querySelectorAll('[data-del]').forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.getAttribute('data-del')
      if (!id || !window.confirm('Delete this asset?')) return
      await runWithFeedback(
        btn,
        async () => {
          await deleteManifestAsset(sectionKey, id)
          await reload()
        },
        { successMessage: 'Asset deleted successfully' },
      )
    }
  })
}

const renderManifestGrid = async (def) => {
  sectionBody.innerHTML = '<div class="loading-inline">Loading section…</div>'
  const manifest = await fetchContentManifest(def.contentKey)
  state.manifest = manifest

  const wrap = document.createElement('div')
  wrap.className = 'card panel-block'
  wrap.innerHTML = `
    <div class="panel-head">
      <h3>Media</h3>
      <button type="button" id="manifestUploadBtn">Upload</button>
    </div>
    <p class="muted">Updated ${manifest.updatedAt ? new Date(manifest.updatedAt).toLocaleString() : '—'}</p>
    <h4 class="slot-label">Videos</h4>
    <div id="vidGrid" class="media-grid"></div>
    <h4 class="slot-label" style="margin-top:14px">Images</h4>
    <div id="imgGrid" class="media-grid"></div>
    <h4 class="slot-label" style="margin-top:14px">Documents</h4>
    <div id="docGrid" class="media-grid"></div>
  `
  sectionBody.innerHTML = ''
  sectionBody.appendChild(wrap)

  const fill = (id, items, label) => {
    const el = wrap.querySelector(id)
    el.innerHTML = (items || []).map((it) => mediaItem(it, label)).join('') || '<p class="muted">No items.</p>'
  }

  fill('#vidGrid', manifest.videos, 'video')
  fill('#imgGrid', manifest.images, 'image')
  fill('#docGrid', manifest.documents, 'document')

  const reload = async () => renderManifestGrid(def)

  wrap.querySelector('#manifestUploadBtn').onclick = () => {
    openEditor({
      title: 'Upload media',
      fields: [
        {
          name: 'kind',
          label: 'Kind',
          type: 'select',
          options: [
            { value: 'video', label: 'Video' },
            { value: 'image', label: 'Image' },
            { value: 'document', label: 'Document' },
            { value: 'audio', label: 'Audio' },
          ],
          value: 'video',
        },
        { name: 'targetId', label: 'Target id (optional — replaces id slot)' },
        { name: 'title', label: 'Title' },
        { name: 'file', label: 'File', type: 'file', required: true },
      ],
      onSubmit: async (values) => {
        const fileInput = editorForm.querySelector('input[name="file"]')
        const file = fileInput?.files?.[0]
        if (!file) throw new Error('Choose a file.')
        await uploadManifestFile(def.contentKey, {
          file,
          kind: values.kind || 'video',
          targetId: values.targetId || '',
          title: values.title || '',
        })
        await reload()
      },
    })
  }

  attachDeleteHandlers(wrap, def.contentKey, reload)
}

const renderLearnSection = async (def) => {
  sectionBody.innerHTML = '<div class="loading-inline">Loading videos…</div>'
  const manifest = await fetchContentManifest(def.contentKey)
  const wrap = document.createElement('div')
  wrap.className = 'card panel-block'
  wrap.innerHTML = `
    <div class="panel-head">
      <h3>Training videos</h3>
      <button type="button" id="learnUploadBtn">Upload video</button>
    </div>
    <div id="learnGrid" class="media-grid"></div>
  `
  sectionBody.innerHTML = ''
  sectionBody.appendChild(wrap)

  const grid = wrap.querySelector('#learnGrid')
  grid.innerHTML = (manifest.videos || [])
    .map((it) => mediaItem(it, 'video'))
    .join('') || '<p class="muted">No videos in database — upload or run Sync S3.</p>'

  const reload = async () => renderLearnSection(def)

  wrap.querySelector('#learnUploadBtn').onclick = () => {
    openEditor({
      title: 'Upload Learn & Train video',
      fields: [
        { name: 'targetId', label: 'Video id (card id, e.g. flood-barriers)', required: true },
        { name: 'title', label: 'Title' },
        { name: 'file', label: 'Video file', type: 'file', required: true },
      ],
      onSubmit: async (values) => {
        const fileInput = editorForm.querySelector('input[name="file"]')
        const file = fileInput?.files?.[0]
        if (!file) throw new Error('Choose a file.')
        await uploadManifestFile(def.contentKey, {
          file,
          kind: 'video',
          targetId: values.targetId || '',
          title: values.title || '',
        })
        await reload()
      },
    })
  }

  attachDeleteHandlers(wrap, def.contentKey, reload)
}

const renderInfraSection = async (def) => {
  sectionBody.innerHTML = '<div class="loading-inline">Loading infra models…</div>'
  const manifest = await fetchContentManifest(def.contentKey)
  const wrap = document.createElement('div')
  wrap.className = 'card panel-block'
  wrap.innerHTML = `
    <div class="panel-head">
      <h3>Infra model media</h3>
      <button type="button" id="infraUploadBtn">Upload</button>
    </div>
    <div class="infra-split">
      <div>
        <h4 class="slot-label">Images</h4>
        <div id="infraImg" class="media-grid"></div>
      </div>
      <div>
        <h4 class="slot-label">PDFs</h4>
        <div id="infraDoc" class="media-grid"></div>
      </div>
      <div>
        <h4 class="slot-label">Videos</h4>
        <div id="infraVid" class="media-grid"></div>
      </div>
    </div>
  `
  sectionBody.innerHTML = ''
  sectionBody.appendChild(wrap)

  const fill = (id, items, label) => {
    const el = wrap.querySelector(id)
    el.innerHTML = (items || []).map((it) => mediaItem(it, label)).join('') || '<p class="muted">None.</p>'
  }

  fill('#infraImg', manifest.images, 'image')
  fill('#infraDoc', manifest.documents, 'document')
  fill('#infraVid', manifest.videos, 'video')

  const reload = async () => renderInfraSection(def)

  wrap.querySelector('#infraUploadBtn').onclick = () => {
    openEditor({
      title: 'Upload infra model asset',
      fields: [
        {
          name: 'kind',
          label: 'Kind',
          type: 'select',
          options: [
            { value: 'image', label: 'Model image' },
            { value: 'document', label: 'Model PDF' },
            { value: 'video', label: 'Official video' },
          ],
          value: 'image',
        },
        { name: 'targetId', label: 'Model / slot id (e.g. layout or model id)', required: true },
        { name: 'title', label: 'Title' },
        { name: 'file', label: 'File', type: 'file', required: true },
      ],
      onSubmit: async (values) => {
        const fileInput = editorForm.querySelector('input[name="file"]')
        const file = fileInput?.files?.[0]
        if (!file) throw new Error('Choose a file.')
        await uploadManifestFile(def.contentKey, {
          file,
          kind: values.kind || 'image',
          targetId: values.targetId || '',
          title: values.title || '',
        })
        await reload()
      },
    })
  }

  attachDeleteHandlers(wrap, def.contentKey, reload)
}

const renderDisasterSection = async (def) => {
  sectionBody.innerHTML = '<div class="loading-inline">Loading Disaster Dashboard CMS…</div>'
  const manifest = await fetchContentManifest(def.contentKey)
  const pages = Array.isArray(manifest.pages)
    ? [...manifest.pages].sort((a, b) => Number(a.order) - Number(b.order))
    : []

  const wrap = document.createElement('div')
  wrap.innerHTML = `
    <div class="card panel-block">
      <h3>Disaster Dashboard pages (MongoDB)</h3>
      <p class="muted">Each row is a CMS page (<code>pageId</code> usually <code>&lt;hazardId&gt;-1</code>). Upload media with <strong>Quick S3 upload</strong> below, copy the returned URL into guidance media or content fields.</p>
      <div id="ddPageList" class="dd-page-list" style="display:flex;flex-wrap:wrap;gap:8px;margin:12px 0"></div>
      <button type="button" class="secondary" id="ddReload">Reload list</button>
    </div>
    <div class="card panel-block" id="ddEditorPane">
      <h3>Edit selected page</h3>
      <label><span>pageId</span><input type="text" id="ddPageId" readonly /></label>
      <label><span>hazardId</span><input type="text" id="ddHazardId" required /></label>
      <label><span>title</span><input type="text" id="ddTitle" /></label>
      <label><span>order</span><input type="number" id="ddOrder" step="1" /></label>
      <label><span>description</span><textarea id="ddDesc" rows="4"></textarea></label>
      <label><span>icon (lucide slug)</span><input type="text" id="ddIcon" placeholder="e.g. waves" /></label>
      <label><span>cardColorClass</span><input type="text" id="ddCardColor" placeholder="e.g. bg-blue-500" /></label>
      <label><span>timeline JSON</span><textarea id="ddTimeline" rows="5" placeholder='[{"year":2010,"duration":"3 months"}]'></textarea></label>
      <label><span>seasonalPeriod</span><input type="text" id="ddSeasonal" /></label>
      <label><span>seasonalMonths JSON</span><textarea id="ddMonths" rows="2" placeholder="[5,6,7,8]"></textarea></label>
      <label><span>guidance JSON (before/during/after items)</span><textarea id="ddGuidance" rows="10"></textarea></label>
      <fieldset>
        <legend>guidanceMedia (main strip)</legend>
        <label><span>image URL</span><input type="text" id="ddGmImg" /></label>
        <label><span>video URL</span><input type="text" id="ddGmVid" /></label>
        <label><span>audio URL</span><input type="text" id="ddGmAud" /></label>
      </fieldset>
      <label><span>backgroundImage URL</span><input type="text" id="ddBgImg" /></label>
      <label><span>backgroundVideo URL</span><input type="text" id="ddBgVid" /></label>
      <fieldset>
        <legend>styles</legend>
        <label><span>primaryColor</span><input type="text" id="ddStP" /></label>
        <label><span>secondaryColor</span><input type="text" id="ddStS" /></label>
        <label><span>textColor</span><input type="text" id="ddStT" /></label>
      </fieldset>
      <p class="muted">Preview (guidance strip)</p>
      <div id="ddPreview" style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start;margin-bottom:12px"></div>
      <div class="actions">
        <button type="button" id="ddSave">Save to MongoDB</button>
        <button type="button" class="danger secondary" id="ddDelete">Delete page</button>
      </div>
    </div>
    <div class="card panel-block">
      <h3>Quick S3 upload (disasterdashboard / folder)</h3>
      <p class="muted">Uploads create <code>Content</code> rows and appear in the manifest; you can also paste URLs into the form above.</p>
      <div id="ddLegacyBuckets"></div>
    </div>
  `

  sectionBody.innerHTML = ''
  sectionBody.appendChild(wrap)

  const el = (id) => wrap.querySelector(`#${id}`)
  let selectedPageId = pages[0]?.pageId || ''

  const fillPreview = (content) => {
    const pv = el('ddPreview')
    if (!pv) return
    const gm = content?.guidanceMedia || {}
    const bits = []
    if (gm.image) bits.push(`<div><div class="muted">guidance image</div><img src="${escapeHtml(gm.image)}" alt="" style="max-height:120px;border-radius:8px" loading="lazy" /></div>`)
    if (gm.video) bits.push(`<div><div class="muted">guidance video</div><video src="${escapeHtml(gm.video)}" muted controls style="max-height:120px;border-radius:8px;width:240px"></video></div>`)
    if (gm.audio) bits.push(`<div><div class="muted">guidance audio</div><audio src="${escapeHtml(gm.audio)}" controls></audio></div>`)
    if (content?.backgroundImage) bits.push(`<div><div class="muted">page bg image</div><img src="${escapeHtml(content.backgroundImage)}" alt="" style="max-height:120px;border-radius:8px" loading="lazy" /></div>`)
    pv.innerHTML = bits.length ? bits.join('') : '<span class="muted">No media URLs yet</span>'
  }

  const loadPageIntoForm = async (pageId) => {
    if (!pageId) return
    selectedPageId = pageId
    let doc
    try {
      doc = await api('/api/disaster-dashboard/' + encodeURIComponent(pageId))
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Load failed', 'error')
      return
    }
    const c = doc.content && typeof doc.content === 'object' ? doc.content : {}
    const st = doc.styles && typeof doc.styles === 'object' ? doc.styles : {}
    el('ddPageId').value = doc.pageId || ''
    el('ddHazardId').value = doc.hazardId || ''
    el('ddTitle').value = doc.title || ''
    el('ddOrder').value = String(doc.order ?? 0)
    el('ddDesc').value = c.description || ''
    el('ddIcon').value = c.icon || ''
    el('ddCardColor').value = c.cardColorClass || ''
    el('ddTimeline').value = JSON.stringify(c.timeline || [], null, 2)
    el('ddSeasonal').value = c.seasonalPeriod || ''
    el('ddMonths').value = JSON.stringify(c.seasonalMonths || [], null, 2)
    el('ddGuidance').value = JSON.stringify(c.guidance || { before: [], during: [], after: [] }, null, 2)
    const gm = c.guidanceMedia || {}
    el('ddGmImg').value = gm.image || ''
    el('ddGmVid').value = gm.video || ''
    el('ddGmAud').value = gm.audio || ''
    el('ddBgImg').value = c.backgroundImage || ''
    el('ddBgVid').value = c.backgroundVideo || ''
    el('ddStP').value = st.primaryColor || ''
    el('ddStS').value = st.secondaryColor || ''
    el('ddStT').value = st.textColor || ''
    fillPreview(c)
  }

  const renderPageButtons = () => {
    const host = el('ddPageList')
    if (!host) return
    host.innerHTML = pages
      .map(
        (p) =>
          `<button type="button" class="secondary" data-pid="${escapeHtml(p.pageId)}">${escapeHtml(p.title || p.pageId)} <span class="muted">(${escapeHtml(p.hazardId)})</span></button>`,
      )
      .join('')
    host.querySelectorAll('button[data-pid]').forEach((btn) => {
      btn.onclick = () => {
        const pid = btn.getAttribute('data-pid')
        void loadPageIntoForm(pid)
      }
    })
  }

  const legacyHost = el('ddLegacyBuckets')
  legacyHost.innerHTML = DISASTER_TYPES.map((dt) => {
    return `
      <div class="disaster-block" data-disaster="${dt.id}" style="margin-bottom:16px;padding:12px;border:1px solid var(--border, #ddd);border-radius:8px">
        <h4>${dt.label}</h4>
        <div class="media-actions">
          <button type="button" class="secondary" data-upload="${dt.id}" data-kind="image">image</button>
          <button type="button" data-upload="${dt.id}" data-kind="video">video</button>
          <button type="button" class="secondary" data-upload="${dt.id}" data-kind="audio">audio</button>
        </div>
      </div>
    `
  }).join('')

  const reload = async () => renderDisasterSection(def)

  el('ddReload').onclick = () => void reload()
  el('ddSave').onclick = async () => {
    const pageId = el('ddPageId').value.trim()
    const hazardId = el('ddHazardId').value.trim()
    if (!pageId || !hazardId) {
      showToast('pageId and hazardId required', 'error')
      return
    }
    let timeline
    let seasonalMonths
    let guidance
    try {
      timeline = JSON.parse(el('ddTimeline').value || '[]')
    } catch {
      showToast('timeline JSON invalid', 'error')
      return
    }
    try {
      seasonalMonths = JSON.parse(el('ddMonths').value || '[]')
    } catch {
      showToast('seasonalMonths JSON invalid', 'error')
      return
    }
    try {
      guidance = JSON.parse(el('ddGuidance').value || '{}')
    } catch {
      showToast('guidance JSON invalid', 'error')
      return
    }
    const content = {
      textBlocks: [],
      images: [],
      videos: [],
      audios: [],
      icons: [],
      description: el('ddDesc').value,
      icon: el('ddIcon').value,
      cardColorClass: el('ddCardColor').value,
      timeline,
      seasonalPeriod: el('ddSeasonal').value,
      seasonalMonths,
      guidance,
      guidanceMedia: {
        image: el('ddGmImg').value.trim(),
        video: el('ddGmVid').value.trim(),
        audio: el('ddGmAud').value.trim(),
      },
      backgroundImage: el('ddBgImg').value.trim(),
      backgroundVideo: el('ddBgVid').value.trim(),
    }
    const styles = {
      primaryColor: el('ddStP').value.trim(),
      secondaryColor: el('ddStS').value.trim(),
      textColor: el('ddStT').value.trim(),
    }
    try {
      await api('/api/admin/disaster-dashboard', {
        method: 'POST',
        body: JSON.stringify({
          pageId,
          hazardId,
          title: el('ddTitle').value,
          order: Number(el('ddOrder').value) || 0,
          content,
          styles,
        }),
      })
      showToast('Page saved.', 'success')
      fillPreview(content)
      await reload()
      await loadPageIntoForm(pageId)
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Save failed', 'error')
    }
  }

  el('ddDelete').onclick = async () => {
    const pageId = el('ddPageId').value.trim()
    if (!pageId || !window.confirm(`Delete page ${pageId}?`)) return
    try {
      await api('/api/admin/disaster-dashboard/' + encodeURIComponent(pageId), { method: 'DELETE' })
      showToast('Deleted.', 'success')
      await reload()
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Delete failed', 'error')
    }
  }

  ;['ddGmImg', 'ddGmVid', 'ddGmAud', 'ddBgImg', 'ddBgVid'].forEach((fid) => {
    const node = el(fid)
    if (node)
      node.addEventListener('input', () => {
        fillPreview({
          guidanceMedia: {
            image: el('ddGmImg').value,
            video: el('ddGmVid').value,
            audio: el('ddGmAud').value,
          },
          backgroundImage: el('ddBgImg').value,
          backgroundVideo: el('ddBgVid').value,
        })
      })
  })

  renderPageButtons()
  legacyHost.querySelectorAll('[data-upload]').forEach((btn) => {
    btn.onclick = () => {
      const disaster = btn.getAttribute('data-upload')
      const kind = btn.getAttribute('data-kind')
      openEditor({
        title: `Upload ${kind} · ${disaster}`,
        fields: [
          { name: 'title', label: 'Title' },
          { name: 'file', label: 'File', type: 'file', required: true },
        ],
        onSubmit: async (values) => {
          const fileInput = editorForm.querySelector('input[name="file"]')
          const file = fileInput?.files?.[0]
          if (!file) throw new Error('Choose a file.')
          await uploadManifestFile(def.contentKey, {
            file,
            kind: kind === 'audio' ? 'audio' : kind,
            targetId: disaster,
            title: values.title || '',
          })
          await reload()
        },
      })
    }
  })

  if (selectedPageId) await loadPageIntoForm(selectedPageId)
  else if (pages[0]?.pageId) await loadPageIntoForm(pages[0].pageId)
}

const renderSection = async (def) => {
  setError('')
  revealSectionChrome(def)
  try {
    if (def.mode === 'inventory') await renderInventorySection()
    else if (def.mode === 'codes') await renderCodesSection()
    else if (def.mode === 'manifest') await renderManifestGrid(def)
    else if (def.mode === 'learn') await renderLearnSection(def)
    else if (def.mode === 'infra') await renderInfraSection(def)
    else if (def.mode === 'disaster') await renderDisasterSection(def)
    else if (def.mode === 'homepage') await renderHomepageSection()
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to load section.'
    setError(msg)
    showToast(msg, 'error')
    sectionBody.innerHTML = '<div class="card panel-block"><p class="muted">Could not load this section.</p></div>'
  }
}

const renderHome = () => {
  dashboardCards.innerHTML = ''
  SECTION_DEFS.forEach((def) => {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'dash-card card'
    btn.innerHTML = `
      <div class="dash-card-icon">${def.icon}</div>
      <div>
        <h3>${def.title}</h3>
        <p>${def.subtitle}</p>
      </div>
    `
    btn.onclick = () => {
      location.hash = def.id
    }
    dashboardCards.appendChild(btn)
  })
}

const onHashChange = () => {
  const raw = (location.hash || '').replace(/^#/, '')
  if (!raw) {
    showHome()
    return
  }
  const def = SECTION_DEFS.find((s) => s.id === raw)
  if (def) {
    void renderSection(def)
  }
}

document.getElementById('backHomeBtn').onclick = () => {
  showHome()
}

const runSyncS3 = async (syncBtn) => {
  setError('')
  await runWithFeedback(
    syncBtn,
    async () => {
      const res = await fetch('/api/admin/sync-s3', { method: 'POST', cache: 'no-store' })
      const payload = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(payload.error || `Sync failed: ${res.status}`)
      const n = Number(payload.upserted ?? 0) || 0
      showToast(`Sync complete: ${n} objects indexed.`, 'success')
      if (location.hash) onHashChange()
    },
    { showSuccess: false },
  ).catch((e) => {
    setError(e instanceof Error ? e.message : 'Sync failed.')
  })
}

const bootstrap = async () => {
  renderHome()
  setError('')
  try {
    const payload = await api('/api/admin/session')
    if (sessionInfo) {
      sessionInfo.textContent = `${payload.email} · session valid until ${new Date(payload.expiresAt).toLocaleString()}`
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Session error.'
    setError(msg)
    showToast(msg, 'error')
  }

  const topbar = document.querySelector('.topbar')
  const link = document.getElementById('publicPortalLink')
  if (topbar && link) {
    const syncBtn = document.createElement('button')
    syncBtn.type = 'button'
    syncBtn.className = 'secondary'
    syncBtn.textContent = 'Sync S3'
    syncBtn.onclick = () => void runSyncS3(syncBtn)
    topbar.insertBefore(syncBtn, link)
  }

  window.addEventListener('hashchange', onHashChange)
  if (location.hash) {
    onHashChange()
  }
}

bootstrap()
