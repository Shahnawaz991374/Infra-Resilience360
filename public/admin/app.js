const state = {
  token: localStorage.getItem('r360_admin_token') || '',
  session: null,
  codes: [],
  hubs: [],
  entries: [],
}

const loginView = document.getElementById('loginView')
const dashboardView = document.getElementById('dashboardView')
const loginForm = document.getElementById('loginForm')
const loginError = document.getElementById('loginError')
const panelError = document.getElementById('panelError')
const sessionInfo = document.getElementById('sessionInfo')
const editorDialog = document.getElementById('editorDialog')
const editorForm = document.getElementById('editorForm')

const jsonHeaders = () => ({
  'Content-Type': 'application/json',
  ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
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

const setAuthView = (loggedIn) => {
  loginView.classList.toggle('hidden', loggedIn)
  dashboardView.classList.toggle('hidden', !loggedIn)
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
    const input = field.type === 'textarea' ? document.createElement('textarea') : document.createElement('input')
    if (field.type && field.type !== 'textarea') input.type = field.type
    input.name = field.name
    input.value = field.value ?? ''
    if (field.required) input.required = true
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

const renderCodes = () => {
  const tbody = document.getElementById('codesTableBody')
  tbody.innerHTML = ''

  state.codes.forEach((code) => {
    const row = document.createElement('tr')
    row.innerHTML = `
      <td>${code.title || ''}</td>
      <td>${code.codeKey || ''}</td>
      <td>${code.category || ''}</td>
      <td>${code.year || ''}</td>
      <td>${code.active ? 'Active' : 'Inactive'}</td>
      <td>${code.notes || ''}</td>
      <td>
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

const renderHubs = () => {
  const hubsBody = document.getElementById('hubsTableBody')
  const entriesBody = document.getElementById('entriesTableBody')
  hubsBody.innerHTML = ''
  entriesBody.innerHTML = ''

  state.hubs.forEach((hub) => {
    const row = document.createElement('tr')
    row.innerHTML = `
      <td>${hub.name || ''}</td>
      <td>${hub.district || ''}</td>
      <td>${hub.status || ''}</td>
      <td>${hub.stock_percentage ?? 0}</td>
      <td>${hub.damage_percentage ?? 0}</td>
      <td>
        <div class="row-actions">
          <button data-edit-hub="${hub.id}">Edit</button>
          <button class="secondary" data-delete-hub="${hub.id}">Delete</button>
        </div>
      </td>
    `
    hubsBody.appendChild(row)
  })

  state.entries.forEach((entry) => {
    const row = document.createElement('tr')
    const hub = state.hubs.find((item) => item.id === entry.hub_id)
    row.innerHTML = `
      <td>${hub?.name || entry.hub_id || ''}</td>
      <td>${entry.name || ''}</td>
      <td>${entry.unit || ''}</td>
      <td>${entry.closing ?? 0}</td>
      <td>${entry.percentage_remaining ?? 0}</td>
      <td>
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
        fields: [
          { name: 'name', label: 'Name', value: hub.name, required: true },
          { name: 'location', label: 'Location', value: hub.location || '' },
          { name: 'district', label: 'District', value: hub.district || '' },
          { name: 'latitude', label: 'Latitude', type: 'number', value: hub.latitude ?? 0 },
          { name: 'longitude', label: 'Longitude', type: 'number', value: hub.longitude ?? 0 },
          { name: 'capacity', label: 'Capacity', type: 'number', value: hub.capacity ?? 0 },
          { name: 'status', label: 'Status (ready/moderate/critical)', value: hub.status || 'moderate' },
        ],
        onSubmit: async (values) => {
          await api(`/api/admin/material-hubs/hubs/${id}`, {
            method: 'PATCH',
            body: JSON.stringify(values),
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
          { name: 'hub_id', label: 'Hub ID', value: entry.hub_id, required: true },
          { name: 'name', label: 'Material', value: entry.name, required: true },
          { name: 'unit', label: 'Unit', value: entry.unit || 'units' },
          { name: 'opening', label: 'Opening', type: 'number', value: entry.opening ?? 0 },
          { name: 'received', label: 'Received', type: 'number', value: entry.received ?? 0 },
          { name: 'issued', label: 'Issued', type: 'number', value: entry.issued ?? 0 },
          { name: 'damaged', label: 'Damaged', type: 'number', value: entry.damaged ?? 0 },
        ],
        onSubmit: async (values) => {
          await api(`/api/admin/material-hubs/entries/${id}`, {
            method: 'PATCH',
            body: JSON.stringify(values),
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

const refreshData = async () => {
  panelError.textContent = ''
  try {
    const [codesPayload, hubsPayload] = await Promise.all([
      api('/api/admin/green-codes'),
      api('/api/admin/material-hubs'),
    ])

    state.codes = Array.isArray(codesPayload.codes) ? codesPayload.codes : []
    state.hubs = Array.isArray(hubsPayload.hubs) ? hubsPayload.hubs : []
    state.entries = Array.isArray(hubsPayload.entries) ? hubsPayload.entries : []

    renderCodes()
    renderHubs()
    updateMetrics()
  } catch (error) {
    panelError.textContent = error instanceof Error ? error.message : 'Unable to load admin data.'
  }
}

const attachEvents = () => {
  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault()
    loginError.textContent = ''

    try {
      const payload = await api('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({
          email: document.getElementById('emailInput').value,
          password: document.getElementById('passwordInput').value,
        }),
      })

      state.token = payload.token
      localStorage.setItem('r360_admin_token', state.token)
      sessionInfo.textContent = `${payload.email} · session valid until ${new Date(payload.expiresAt).toLocaleString()}`
      setAuthView(true)
      await refreshData()
    } catch (error) {
      loginError.textContent = error instanceof Error ? error.message : 'Login failed.'
    }
  })

  document.getElementById('logoutBtn').onclick = async () => {
    try {
      await api('/api/admin/logout', { method: 'POST' })
    } catch {
      // ignore
    }
    state.token = ''
    localStorage.removeItem('r360_admin_token')
    setAuthView(false)
  }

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
        { name: 'hub_id', label: 'Hub ID', required: true },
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
}

const bootstrap = async () => {
  attachEvents()
  if (!state.token) {
    setAuthView(false)
    return
  }

  try {
    const payload = await api('/api/admin/session')
    sessionInfo.textContent = `${payload.email} · session valid until ${new Date(payload.expiresAt).toLocaleString()}`
    setAuthView(true)
    await refreshData()
  } catch {
    localStorage.removeItem('r360_admin_token')
    state.token = ''
    setAuthView(false)
  }
}

bootstrap()
