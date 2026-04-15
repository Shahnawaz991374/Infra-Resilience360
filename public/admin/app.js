const state = {
  session: null,
  codes: [],
  discoveredCodeKeys: [],
  hubs: [],
  entries: [],
  contentManifest: null,
}

const CONTENT_SECTIONS = [
  'learn',
  'retrofit',
  'infraModels',
  'designToolkit',
  'smartConstruction',
  'materialHubs',
  'pgbc',
  'bestPractices',
  'readiness',
  'riskMaps',
  'disasterDashboard',
]

const panelError = document.getElementById('panelError')
const sessionInfo = document.getElementById('sessionInfo')
const editorDialog = document.getElementById('editorDialog')
const editorForm = document.getElementById('editorForm')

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
  })
  const payload = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(payload.error || `Request failed: ${res.status}`)
  }
  return payload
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

  editorForm.onsubmit = async (event) => {
    event.preventDefault()
    const formData = new FormData(editorForm)
    const values = Object.fromEntries(formData.entries())
    await onSubmit(values)
    editorDialog.close()
  }

  actions.querySelector('[data-close="1"]').onclick = () => editorDialog.close()
  editorDialog.showModal()
}

const toFieldLabel = (key) =>
  String(key || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())

const parseBooleanLike = (raw, fallback = false) => {
  const value = String(raw ?? '').trim().toLowerCase()
  if (!value) return fallback
  if (['true', '1', 'yes', 'y', 'on'].includes(value)) return true
  if (['false', '0', 'no', 'n', 'off'].includes(value)) return false
  return fallback
}

const inferFieldType = (value, key) => {
  if (typeof value === 'number' && Number.isFinite(value)) return 'number'
  if (typeof value === 'boolean') return 'text'
  const normalizedKey = String(key || '').toLowerCase()
  if (normalizedKey.includes('notes') || normalizedKey.includes('description')) return 'textarea'
  if (typeof value === 'string' && value.length > 100) return 'textarea'
  return 'text'
}

const buildDynamicEditorFields = (record, { excludeKeys = [], readOnlyKeys = [] } = {}) => {
  const excluded = new Set(excludeKeys)
  const readOnly = new Set(readOnlyKeys)

  return Object.keys(record || {})
    .filter((key) => !excluded.has(key))
    .map((key) => {
      const value = record[key]
      return {
        name: key,
        label: toFieldLabel(key),
        type: inferFieldType(value, key),
        value: typeof value === 'boolean' ? String(value) : value ?? '',
        required: key === 'name',
        disabled: readOnly.has(key),
      }
    })
}

const coerceValuesFromRecord = (inputValues, templateRecord) => {
  const output = {}
  Object.entries(inputValues || {}).forEach(([key, rawValue]) => {
    const templateValue = templateRecord ? templateRecord[key] : undefined
    const value = typeof rawValue === 'string' ? rawValue.trim() : rawValue

    if (typeof templateValue === 'number') {
      output[key] = value === '' ? null : Number(value)
      return
    }

    if (typeof templateValue === 'boolean') {
      output[key] = parseBooleanLike(value, Boolean(templateValue))
      return
    }

    output[key] = value
  })
  return output
}

const renderCodes = () => {
  const tbody = document.getElementById('codesTableBody')
  tbody.innerHTML = ''

  state.codes.forEach((code) => {
    const row = document.createElement('tr')
    row.innerHTML = `
      <td class="cell-clip" title="${code.title || ''}">${code.title || ''}</td>
      <td class="cell-clip" title="${code.codeKey || ''}">${code.codeKey || ''}</td>
      <td class="cell-clip" title="${code.category || ''}">${code.category || ''}</td>
      <td>${code.year || ''}</td>
      <td>${code.active ? 'Active' : 'Inactive'}</td>
      <td class="cell-clip" title="${code.notes || ''}">${code.notes || ''}${code.pdfPath ? `<div><a href="/pgbc/${code.pdfPath}" target="_blank" rel="noreferrer">Open PDF</a></div>` : ''}</td>
      <td class="cell-actions">
        <div class="row-actions">
          <button data-edit="${code.id}">Edit</button>
          <button class="secondary" data-delete="${code.id}">Delete</button>
        </div>
      </td>
    `
    tbody.appendChild(row)
  })

  tbody.querySelectorAll('[data-edit]').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.getAttribute('data-edit')
      const record = state.codes.find((item) => item.id === id)
      if (!record) return
      openEditor({
        title: 'Edit Green Building Code',
        fields: [
          { name: 'title', label: 'Title', value: record.title, required: true },
          { name: 'codeKey', label: 'Code Key', value: record.codeKey || '' },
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
          await refreshData()
        },
      })
    }
  })

  tbody.querySelectorAll('[data-delete]').forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.getAttribute('data-delete')
      if (!window.confirm('Delete this code record?')) return
      await api(`/api/admin/green-codes/${id}`, { method: 'DELETE' })
      await refreshData()
    }
  })
}

const renderCodesDiscoveryBanner = () => {
  const banner = document.getElementById('discoveredCodesBanner')
  const text = document.getElementById('discoveredCodesText')
  if (!banner || !text) return

  const keys = Array.isArray(state.discoveredCodeKeys) ? state.discoveredCodeKeys.filter(Boolean) : []
  if (keys.length === 0) {
    banner.classList.add('hidden')
    text.textContent = ''
    return
  }

  text.textContent = keys.join(', ')
  banner.classList.remove('hidden')
}

const renderHubs = () => {
  const hubsBody = document.getElementById('hubsTableBody')
  const entriesBody = document.getElementById('entriesTableBody')
  hubsBody.innerHTML = ''
  entriesBody.innerHTML = ''

  state.hubs.forEach((hub) => {
    const row = document.createElement('tr')
    row.innerHTML = `
      <td class="cell-clip" title="${hub.name || ''}">${hub.name || ''}</td>
      <td class="cell-clip" title="${hub.district || ''}">${hub.district || ''}</td>
      <td>${hub.status || ''}</td>
      <td>${hub.stock_percentage ?? 0}</td>
      <td>${hub.damage_percentage ?? 0}</td>
      <td class="cell-actions">
        <div class="row-actions">
          <button data-edit-hub="${hub.id}">Edit</button>
          <button class="secondary" data-delete-hub="${hub.id}">Delete</button>
        </div>
      </td>
    `
    hubsBody.appendChild(row)
  })

  const totalByMaterial = state.entries.reduce((map, entry) => {
    const key = String(entry.name || '').trim().toLowerCase()
    map[key] = (map[key] || 0) + Number(entry.closing ?? 0)
    return map
  }, {})

  state.entries
    .slice()
    .sort((left, right) => {
      const hubA = state.hubs.find((item) => item.id === left.hub_id)?.name || left.hub_id || ''
      const hubB = state.hubs.find((item) => item.id === right.hub_id)?.name || right.hub_id || ''
      const byHub = String(hubA).localeCompare(String(hubB))
      if (byHub !== 0) return byHub
      return String(left.name || '').localeCompare(String(right.name || ''))
    })
    .forEach((entry) => {
    const row = document.createElement('tr')
    const hub = state.hubs.find((item) => item.id === entry.hub_id)
    const materialKey = String(entry.name || '').trim().toLowerCase()
    const totalQty = Number(totalByMaterial[materialKey] || 0)
    const hubQty = Number(entry.closing ?? 0)
    const balance = Math.max(0, totalQty - hubQty)
    row.innerHTML = `
      <td class="cell-clip" title="${hub?.name || entry.hub_id || ''}">${hub?.name || entry.hub_id || ''}</td>
      <td class="cell-clip" title="${entry.name || ''}">${entry.name || ''}</td>
      <td>${totalQty}</td>
      <td>${hubQty}</td>
      <td>${balance}</td>
      <td class="cell-actions">
        <div class="row-actions">
          <button data-edit-entry="${entry.id}">Edit</button>
          <button class="secondary" data-delete-entry="${entry.id}">Delete</button>
        </div>
      </td>
    `
    entriesBody.appendChild(row)
  })

  hubsBody.querySelectorAll('[data-edit-hub]').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.getAttribute('data-edit-hub')
      const hub = state.hubs.find((item) => item.id === id)
      if (!hub) return
      openEditor({
        title: 'Edit Material Hub',
        fields: buildDynamicEditorFields(hub, {
          excludeKeys: ['id', 'created_at', 'updated_at'],
        }),
        onSubmit: async (values) => {
          const payload = coerceValuesFromRecord(values, hub)
          await api(`/api/admin/material-hubs/hubs/${id}`, {
            method: 'PATCH',
            body: JSON.stringify(payload),
          })
          await refreshData()
        },
      })
    }
  })

  hubsBody.querySelectorAll('[data-delete-hub]').forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.getAttribute('data-delete-hub')
      if (!window.confirm('Delete this hub and all inventory entries?')) return
      await api(`/api/admin/material-hubs/hubs/${id}`, { method: 'DELETE' })
      await refreshData()
    }
  })

  entriesBody.querySelectorAll('[data-edit-entry]').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.getAttribute('data-edit-entry')
      const entry = state.entries.find((item) => item.id === id)
      if (!entry) return
      openEditor({
        title: 'Edit Inventory Entry',
        fields: [
          {
            name: 'hub_id',
            label: 'Hub',
            type: 'select',
            required: true,
            value: entry.hub_id,
            options: state.hubs.map((hub) => ({ value: hub.id, label: hub.name })),
          },
          { name: 'name', label: 'Material Name', required: true, value: entry.name || '' },
          { name: 'unit', label: 'Unit', value: entry.unit || 'units' },
          { name: 'opening', label: 'Opening', type: 'number', value: entry.opening ?? 0 },
          { name: 'received', label: 'Received', type: 'number', value: entry.received ?? 0 },
          { name: 'issued', label: 'Issued', type: 'number', value: entry.issued ?? 0 },
          { name: 'damaged', label: 'Damaged', type: 'number', value: entry.damaged ?? 0 },
        ],
        onSubmit: async (values) => {
          const payload = {
            ...coerceValuesFromRecord(values, entry),
            hub_id: String(values.hub_id || '').trim(),
          }
          await api(`/api/admin/material-hubs/entries/${id}`, {
            method: 'PATCH',
            body: JSON.stringify(payload),
          })
          await refreshData()
        },
      })
    }
  })

  entriesBody.querySelectorAll('[data-delete-entry]').forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.getAttribute('data-delete-entry')
      if (!window.confirm('Delete this inventory entry?')) return
      await api(`/api/admin/material-hubs/entries/${id}`, { method: 'DELETE' })
      await refreshData()
    }
  })
}

const updateMetrics = () => {
  document.getElementById('codesCount').textContent = String(state.codes.length)
  document.getElementById('hubsCount').textContent = String(state.hubs.length)
  document.getElementById('entriesCount').textContent = String(state.entries.length)
}

const getSelectedContentSection = () => {
  const sel = document.getElementById('contentSectionSelect')
  return sel?.value || 'learn'
}

const loadContentManifest = async () => {
  const section = getSelectedContentSection()
  const enc = encodeURIComponent(section)
  try {
    const payload = await api(`/content/${enc}`)
    state.contentManifest = payload
    renderContentTable()
    return
  } catch {
    /* fall back to /api/content */
  }
  const payload = await api(`/api/content/${enc}`)
  state.contentManifest = payload
  renderContentTable()
}

const renderContentTable = () => {
  const tbody = document.getElementById('contentTableBody')
  if (!tbody) return
  tbody.innerHTML = ''
  const manifest = state.contentManifest || { videos: [], images: [], documents: [] }
  const rows = []
  ;['videos', 'images', 'documents'].forEach((bucket) => {
    const label = bucket === 'videos' ? 'video' : bucket === 'images' ? 'image' : 'document'
    ;(manifest[bucket] || []).forEach((item) => {
      rows.push({ bucket, label, item })
    })
  })
  rows.forEach(({ label, item }) => {
    const tr = document.createElement('tr')
    const assetId = item.assetId || item.id
    const url = item.url || ''
    tr.innerHTML = `
      <td>${label}</td>
      <td class="cell-clip" title="${item.id || ''}">${item.id || ''}</td>
      <td class="cell-clip" title="${item.title || ''}">${item.title || ''}</td>
      <td class="cell-clip"><a href="${url}" target="_blank" rel="noreferrer">Open</a></td>
      <td class="cell-actions">
        <button type="button" class="secondary" data-del-content="${assetId}">Delete</button>
      </td>
    `
    tbody.appendChild(tr)
  })
  tbody.querySelectorAll('[data-del-content]').forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.getAttribute('data-del-content')
      if (!id || !window.confirm('Delete this asset?')) return
      const section = getSelectedContentSection()
      await api(`/api/admin/content/${encodeURIComponent(section)}/asset/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      await loadContentManifest()
    }
  })
}

const populateContentSectionSelect = () => {
  const sel = document.getElementById('contentSectionSelect')
  if (!sel) return
  sel.innerHTML = ''
  CONTENT_SECTIONS.forEach((key) => {
    const opt = document.createElement('option')
    opt.value = key
    opt.textContent = key
    sel.appendChild(opt)
  })
}

const refreshData = async () => {
  panelError.textContent = ''
  try {
    const [codesPayload, hubsPayload] = await Promise.all([
      api('/api/admin/green-codes'),
      api('/api/admin/material-hubs'),
    ])

    state.codes = Array.isArray(codesPayload.codes) ? codesPayload.codes : []
    state.discoveredCodeKeys = Array.isArray(codesPayload.discoveredCodeKeys)
      ? codesPayload.discoveredCodeKeys
      : []
    state.hubs = Array.isArray(hubsPayload.hubs) ? hubsPayload.hubs : []
    state.entries = Array.isArray(hubsPayload.entries) ? hubsPayload.entries : []

    renderCodes()
    renderCodesDiscoveryBanner()
    renderHubs()
    updateMetrics()
  } catch (error) {
    panelError.textContent = error instanceof Error ? error.message : 'Unable to load admin data.'
  }
}

const attachEvents = () => {
  document.querySelectorAll('.tab').forEach((button) => {
    button.onclick = () => {
      document.querySelectorAll('.tab').forEach((tab) => tab.classList.remove('active'))
      button.classList.add('active')
      const target = button.getAttribute('data-tab')
      document.querySelectorAll('.panel').forEach((panel) => panel.classList.remove('active-panel'))
      document.getElementById(target).classList.add('active-panel')
    }
  })

  document.getElementById('addCodeBtn').onclick = () => {
    openEditor({
      title: 'Add Green Building Code',
      fields: [
        { name: 'title', label: 'Title', required: true },
        { name: 'codeKey', label: 'Code Key' },
        { name: 'category', label: 'Category', value: 'General' },
        { name: 'year', label: 'Year', type: 'number' },
        { name: 'active', label: 'Active (true/false)', value: 'true' },
        { name: 'notes', label: 'Notes', type: 'textarea' },
      ],
      onSubmit: async (values) => {
        await api('/api/admin/green-codes', {
          method: 'POST',
          body: JSON.stringify({
            ...values,
            year: values.year ? Number(values.year) : null,
            active: String(values.active).toLowerCase() === 'true',
          }),
        })
        await refreshData()
      },
    })
  }

  const uploadCodeBtn = document.getElementById('uploadCodeBtn')
  if (uploadCodeBtn) {
    uploadCodeBtn.onclick = () => {
      openEditor({
        title: 'Upload Green Building Code (PDF)',
        fields: [
          { name: 'title', label: 'Title', required: true },
          { name: 'codeKey', label: 'Code Key' },
          { name: 'category', label: 'Category', value: 'General' },
          { name: 'year', label: 'Year', type: 'number' },
          { name: 'active', label: 'Active (true/false)', value: 'true' },
          { name: 'notes', label: 'Notes', type: 'textarea' },
          { name: 'file', label: 'PDF File', type: 'file', required: true },
        ],
        onSubmit: async () => {
          const fileInput = editorForm.querySelector('input[name="file"]')
          const file = fileInput?.files?.[0]
          if (!file) {
            throw new Error('Please select a PDF file to upload.')
          }

          const formData = new FormData(editorForm)
          await apiForm('/api/admin/green-codes/upload', formData, 'POST')
          await refreshData()
        },
      })
    }
  }

  document.getElementById('addHubBtn').onclick = () => {
    openEditor({
      title: 'Add Material Hub',
      fields: [
        { name: 'name', label: 'Name', required: true },
        { name: 'location', label: 'Location', value: 'Pakistan' },
        { name: 'district', label: 'District', value: 'Unknown' },
        { name: 'latitude', label: 'Latitude', type: 'number', value: '0' },
        { name: 'longitude', label: 'Longitude', type: 'number', value: '0' },
        { name: 'capacity', label: 'Capacity', type: 'number', value: '0' },
        { name: 'status', label: 'Status (ready/moderate/critical)', value: 'moderate' },
      ],
      onSubmit: async (values) => {
        await api('/api/admin/material-hubs/hubs', {
          method: 'POST',
          body: JSON.stringify(values),
        })
        await refreshData()
      },
    })
  }

  document.getElementById('addEntryBtn').onclick = () => {
    openEditor({
      title: 'Add Inventory Entry',
      fields: [
        {
          name: 'hub_id',
          label: 'Hub',
          type: 'select',
          required: true,
          options: state.hubs.map((hub) => ({ value: hub.id, label: hub.name })),
          value: state.hubs[0]?.id || '',
        },
        { name: 'name', label: 'Material Name', required: true },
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
        await refreshData()
      },
    })
  }

  populateContentSectionSelect()
  const contentSectionSelect = document.getElementById('contentSectionSelect')
  if (contentSectionSelect) {
    contentSectionSelect.onchange = () => {
      void loadContentManifest().catch((error) => {
        if (panelError) {
          panelError.textContent = error instanceof Error ? error.message : 'Failed to load section content.'
        }
      })
    }
  }
  const refreshContentBtn = document.getElementById('refreshContentBtn')
  if (refreshContentBtn) {
    refreshContentBtn.onclick = () => {
      void loadContentManifest().catch((error) => {
        if (panelError) {
          panelError.textContent = error instanceof Error ? error.message : 'Failed to load section content.'
        }
      })
    }
  }
  const uploadContentBtn = document.getElementById('uploadContentBtn')
  if (uploadContentBtn) {
    uploadContentBtn.onclick = () => {
      openEditor({
        title: 'Upload section media',
        fields: [
          {
            name: 'kind',
            label: 'Kind',
            type: 'select',
            options: [
              { value: 'video', label: 'video' },
              { value: 'image', label: 'image' },
              { value: 'document', label: 'document' },
            ],
            value: 'video',
          },
          {
            name: 'targetId',
            label: 'Target id (optional: e.g. learn video id flood-barriers, or layout for Infra Models intro)',
          },
          { name: 'title', label: 'Title' },
          { name: 'file', label: 'File', type: 'file', required: true },
        ],
        onSubmit: async (values) => {
          const fileInput = editorForm.querySelector('input[name="file"]')
          const file = fileInput?.files?.[0]
          if (!file) {
            throw new Error('Please choose a file.')
          }
          const fd = new FormData()
          fd.append('file', file)
          fd.append('kind', values.kind || 'video')
          fd.append('targetId', values.targetId || '')
          fd.append('title', values.title || '')
          const section = getSelectedContentSection()
          await apiForm(`/api/admin/content/${encodeURIComponent(section)}/upload`, fd, 'POST')
          await loadContentManifest()
        },
      })
    }
  }
}

const bootstrap = async () => {
  attachEvents()
  try {
    const payload = await api('/api/admin/session')
    if (sessionInfo) {
      sessionInfo.textContent = `${payload.email} · session valid until ${new Date(payload.expiresAt).toLocaleString()}`
    }
    await refreshData()
    try {
      await loadContentManifest()
    } catch {
      /* optional: section API may be unavailable until server deploy */
    }
  } catch (error) {
    if (panelError) {
      panelError.textContent = error instanceof Error ? error.message : 'Unable to load admin data.'
    }
  }
}

bootstrap()
