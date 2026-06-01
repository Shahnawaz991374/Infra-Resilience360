import { showToast, setButtonLoading, runWithFeedback } from './ui.js'
import { renderRetrofitCmsSection } from './retrofitCmsSection.js'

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
    subtitle: 'Live preview · same as public app · inline edit',
    icon: '🏠',
    mode: 'homepage',
  },
  {
    id: 'retrofit-cms',
    title: 'Retrofit Guide',
    subtitle: 'Visual CMS · copy & styles · live preview',
    icon: '🧰',
    mode: 'retrofit-cms',
  },
]

const escapeHtml = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/"/g, '&quot;')

/** Full embedded app + homepage CMS — same bundle as `/admin.html` (no iframe). */
const mountHomepageWysiwygIframe = async () => {
  try {
    location.assign(new URL('../admin.html', window.location.href).href)
  } catch {
    location.assign('/admin.html')
  }
}

const renderRetrofitCms = async () =>
  renderRetrofitCmsSection({
    sectionBody,
    api,
    apiForm,
    showToast,
    setButtonLoading,
    setError,
  })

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

const KNOWN_MATCHED_IDS = {
  learn: [
    'flood-barriers',
    'monsoon-damages',
    'global-best-practice',
    'building-resilience-audit',
    'floodplain-recovery',
    'infra-damages',
    'innovative-tech',
    'innovative-tech-sound',
    'modular-bridge',
    'resilient-structures',
    'stormwater-management',
    'arc-overview',
    'video-3',
  ],
  infra: [
    'flood-housing-cluster-pk',
    'layout',
  ],
}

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

const ADMIN_API_KEY =
  typeof window !== 'undefined' && window.__R360_ADMIN_API_KEY__ != null
    ? String(window.__R360_ADMIN_API_KEY__)
    : 'secure-key'

function resolveApiBaseUrl() {
  if (typeof window === 'undefined') return ''
  if (window.__R360_API_URL__ != null && String(window.__R360_API_URL__).trim()) {
    return String(window.__R360_API_URL__).trim().replace(/\/+$/, '')
  }
  try {
    const meta = document.querySelector('meta[name="r360-api-base"]')
    const fromMeta = meta && String(meta.getAttribute('content') || '').trim()
    if (fromMeta) return fromMeta.replace(/\/+$/, '')
  } catch {
    /* ignore */
  }
  const host = String(window.location?.hostname || '')
  if (/\.vercel\.app$/i.test(host)) {
    return 'https://api.sustainablesolution360.com'
  }
  const o = window.location && window.location.origin
  if (o && !/^file:/i.test(o) && o !== 'null') {
    return o.replace(/\/+$/, '')
  }
  return ''
}

const API_BASE_URL = resolveApiBaseUrl()

const toApiUrl = (url) => {
  const u = String(url || '')
  if (/^https?:\/\//i.test(u)) return u
  if (!u.startsWith('/')) return `${API_BASE_URL}/${u}`.replace(/([^:]\/)\/+/g, '$1')
  return `${API_BASE_URL}${u}`
}

const jsonHeaders = () => ({
  'Content-Type': 'application/json',
})

const api = async (url, options = {}) => {
  const path = String(url)
  const admin = path.includes('/api/admin/')
  const res = await fetch(toApiUrl(url), {
    ...options,
    headers: {
      ...(admin ? { ...jsonHeaders(), 'x-admin-key': ADMIN_API_KEY } : jsonHeaders()),
      ...(options.headers || {}),
      ...(admin ? { 'x-admin-key': ADMIN_API_KEY } : {}),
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
  const admin = String(url).includes('/api/admin/')
  const res = await fetch(toApiUrl(url), {
    method,
    headers: admin ? { 'x-admin-key': ADMIN_API_KEY } : {},
    body: formData,
    cache: 'no-store',
  })
  const payload = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(payload.error || `Request failed: ${res.status}`)
  }
  return payload
}

const fetchLearnCmsMediaVideos = async () => {
  const res = await fetch(toApiUrl('/api/media?section=learn'), { cache: 'no-store' })
  if (!res.ok) throw new Error(`Media list failed: ${res.status}`)
  const data = await res.json().catch(() => ({}))
  const items = Array.isArray(data.items) ? data.items : Array.isArray(data.media) ? data.media : []
  return items.filter((row) => {
    const t = String(row.type || '').toLowerCase()
    const mt = String(row.mediaType || '').toLowerCase()
    const isVideo = t === 'video' || (t === 'background' && mt === 'video')
    const u = String(row.url || '').trim()
    return isVideo && u
  })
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
  if (typeof window !== 'undefined' && window.R360ContentMedia && typeof window.R360ContentMedia.resolvePgbcPdfPath === 'function') {
    return window.R360ContentMedia.resolvePgbcPdfPath(p)
  }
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
          if (sectionKey === 'learn') {
            await api(`/api/admin/media/${encodeURIComponent(id)}`, { method: 'DELETE' })
          } else {
            await deleteManifestAsset(sectionKey, id)
          }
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
  let videos = []
  try {
    videos = await fetchLearnCmsMediaVideos()
  } catch (e) {
    console.warn('[admin learn] /api/media?section=learn failed, falling back to manifest', e)
    const manifest = await fetchContentManifest(def.contentKey)
    videos = manifest.videos || []
  }
  const wrap = document.createElement('div')
  wrap.className = 'card panel-block'
  wrap.innerHTML = `
    <div class="panel-head">
      <h3>Training videos</h3>
      <button type="button" id="learnUploadBtn">Upload video</button>
    </div>
    <p class="muted">Source: Mongo <code>cms_media_library</code> via <code>/api/media?section=learn</code></p>
    <div id="learnGrid" class="media-grid"></div>
  `
  sectionBody.innerHTML = ''
  sectionBody.appendChild(wrap)

  const grid = wrap.querySelector('#learnGrid')
  grid.innerHTML =
    videos.map((it) => learnMediaCard(it)).join('') ||
    '<p class="muted">No videos in database — upload or run Sync S3.</p>'

  const reload = async () => renderLearnSection(def)

  wrap.querySelectorAll('[data-save-title]').forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.getAttribute('data-save-title')
      const input = wrap.querySelector(`input[data-title-id="${id}"]`)
      const title = input?.value?.trim() ?? ''
      if (!id) return
      await runWithFeedback(
        btn,
        async () => {
          await api(`/api/admin/media/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body: JSON.stringify({ title }),
          })
          await reload()
        },
        { successMessage: 'Title saved' },
      )
    }
  })

  wrap.querySelector('#learnUploadBtn').onclick = () => {
    openEditor({
      title: 'Upload Learn & Train video',
      fields: [
        {
          name: 'targetId',
          label: 'Topic id (slug, e.g. flood-barriers)',
          type: 'text',
          required: true,
          value: KNOWN_MATCHED_IDS.learn[0] || 'training',
        },
        { name: 'title', label: 'Display title' },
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

const learnMediaCard = (item) => {
  const url = item.url || ''
  const id = item.id || item._id || ''
  const title = item.title || item.fileName || id || 'Video'
  return `
    <article class="media-card" data-asset="${id}">
      <div class="media-thumb"><video src="${url}" muted playsinline preload="metadata"></video></div>
      <div class="media-meta">
        <label style="display:block;font-size:12px;margin-bottom:4px;">Title
          <input type="text" data-title-id="${id}" value="${String(title).replace(/"/g, '&quot;')}" style="width:100%;" />
        </label>
        <div class="media-actions">
          ${url ? `<a class="secondary" href="${url}" target="_blank" rel="noreferrer">Open</a>` : ''}
          <button type="button" class="secondary" data-save-title="${id}">Save title</button>
          <button type="button" class="danger" data-del="${id}">Delete</button>
        </div>
      </div>
    </article>
  `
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
        {
          name: 'targetId',
          label: 'Model / slot matchedId',
          type: 'select',
          required: true,
          options: KNOWN_MATCHED_IDS.infra.map((id) => ({ value: id, label: id })),
          value: KNOWN_MATCHED_IDS.infra[0],
        },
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
    else if (def.mode === 'homepage') await mountHomepageWysiwygIframe()
    else if (def.mode === 'retrofit-cms') await renderRetrofitCms()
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
      const res = await fetch(toApiUrl('/api/admin/sync-s3'), {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'x-admin-key': ADMIN_API_KEY },
        body: '{}',
      })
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
