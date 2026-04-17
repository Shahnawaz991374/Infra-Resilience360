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
]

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
  try {
    return await api(`/content/${enc}`)
  } catch {
    return await api(`/api/content/${enc}`)
  }
}

const deleteManifestAsset = async (sectionKey, assetId) => {
  await api(`/api/admin/delete/${encodeURIComponent(assetId)}?section=${encodeURIComponent(sectionKey)}`, {
    method: 'DELETE',
  })
}

const uploadManifestFile = async (sectionKey, { file, kind, targetId, title }) => {
  const fd = new FormData()
  fd.append('file', file)
  fd.append('kind', kind)
  fd.append('targetId', targetId || '')
  fd.append('title', title || '')
  await apiForm(`/api/admin/content/${encodeURIComponent(sectionKey)}/upload`, fd, 'POST')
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
  const thumb = isImg
    ? `<img src="${url}" alt="" loading="lazy" />`
    : isVideo
      ? `<video src="${url}" muted playsinline preload="metadata"></video>`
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
  sectionBody.innerHTML = '<div class="loading-inline">Loading disaster assets…</div>'
  const manifest = await fetchContentManifest(def.contentKey)

  const byTarget = (slug) => {
    const match = (item) => String(item.id || '').toLowerCase() === String(slug).toLowerCase()
    return {
      images: (manifest.images || []).filter(match),
      videos: (manifest.videos || []).filter(match),
      docs: (manifest.documents || []).filter(match),
    }
  }

  const wrap = document.createElement('div')
  wrap.innerHTML = DISASTER_TYPES.map((dt) => {
    const { images, videos, docs } = byTarget(dt.id)
    return `
      <div class="disaster-block card" data-disaster="${dt.id}">
        <h4>${dt.label}</h4>
        <div class="disaster-row">
          <div>
            <div class="slot-label">Image</div>
            <div class="media-grid" id="img-${dt.id}"></div>
          </div>
          <div>
            <div class="slot-label">Video</div>
            <div class="media-grid" id="vid-${dt.id}"></div>
          </div>
          <div>
            <div class="slot-label">Audio</div>
            <div class="media-grid" id="aud-${dt.id}"></div>
          </div>
        </div>
        <div class="media-actions" style="margin-top:10px">
          <button type="button" class="secondary" data-upload="${dt.id}" data-kind="image">image</button>
          <button type="button" data-upload="${dt.id}" data-kind="video">video</button>
          <button type="button" class="secondary" data-upload="${dt.id}" data-kind="audio">audio</button>
        </div>
      </div>
    `
  }).join('')

  sectionBody.innerHTML = ''
  sectionBody.appendChild(wrap)

  const renderBucket = (container, items, label) => {
    container.innerHTML = items.map((it) => mediaItem(it, label)).join('') || '<p class="muted">—</p>'
  }

  DISASTER_TYPES.forEach((dt) => {
    const { images, videos, docs } = byTarget(dt.id)
    renderBucket(wrap.querySelector(`#img-${dt.id}`), images, 'image')
    renderBucket(wrap.querySelector(`#vid-${dt.id}`), videos, 'video')
    renderBucket(wrap.querySelector(`#aud-${dt.id}`), docs, 'document')
  })

  const reload = async () => renderDisasterSection(def)

  wrap.querySelectorAll('[data-upload]').forEach((btn) => {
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

  wrap.querySelectorAll('[data-del]').forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.getAttribute('data-del')
      if (!id || !window.confirm('Delete this asset?')) return
      await runWithFeedback(
        btn,
        async () => {
          await deleteManifestAsset(def.contentKey, id)
          await reload()
        },
        { successMessage: 'Asset deleted successfully' },
      )
    }
  })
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
