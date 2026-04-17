/**
 * Retrofit Guide CMS: text overrides + global styles, live iframe preview.
 */

const loadTextKeys = async () => {
  const url = new URL('retrofitCmsTextKeys.json', window.location.href).href
  const res = await fetch(url, { cache: 'no-store' })
  if (!res.ok) throw new Error('Could not load retrofit CMS key list.')
  return res.json()
}

const escapeHtml = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/"/g, '&quot;')

function deepClone(o) {
  return JSON.parse(JSON.stringify(o))
}

export async function renderRetrofitCmsSection({
  sectionBody,
  api,
  apiForm,
  showToast,
  setButtonLoading,
  setError,
}) {
  sectionBody.innerHTML = '<div class="loading-inline">Loading Retrofit CMS…</div>'
  let keys = []
  let payload = {}
  try {
    ;[keys, payload] = await Promise.all([loadTextKeys(), api('/api/cms/retrofit')])
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to load Retrofit CMS.'
    setError(msg)
    sectionBody.innerHTML = `<div class="card panel-block"><p class="muted">${escapeHtml(msg)}</p></div>`
    return
  }

  let draft = deepClone(payload)
  let langTab = 'en'
  let filter = ''

  const root = document.createElement('div')
  root.className = 'retrofit-cms-root'
  root.innerHTML = `
    <div class="card panel-block retrofit-cms-intro">
      <h3>Retrofit Guide CMS</h3>
      <p class="muted">Override UI copy (English / Urdu). Leave a field empty to use the built-in translation. Global styles apply to the retrofit panel in the public app.</p>
      <div class="retrofit-cms-actions">
        <button type="button" class="hp-save-btn" id="retrofitCmsSave">Save</button>
        <button type="button" class="secondary" id="retrofitCmsReset">Reset to defaults</button>
        <button type="button" class="secondary" id="retrofitCmsReloadPreview">Reload preview</button>
        <a class="topbar-link" href="/index.html?cms=retrofit" target="_blank" rel="noopener noreferrer">Open app (retrofit)</a>
      </div>
    </div>
    <div class="card panel-block retrofit-cms-global">
      <h4>Global section styles</h4>
      <form id="retrofitCmsGlobalForm" class="retrofit-cms-global-grid">
        <label><span>Background color</span><input type="color" name="backgroundColor" /></label>
        <label><span>Text color</span><input type="color" name="textColor" /></label>
        <label><span>Transparency</span><input type="range" name="transparency" min="0" max="100" /></label>
        <label class="switch-row"><span>Use video background</span><input type="checkbox" name="isVideoEnabled" /></label>
        <label><span>Background image</span><input type="file" name="globalBackgroundImage" accept="image/*" /></label>
        <label><span>Background video</span><input type="file" name="globalBackgroundVideo" accept="video/*" /></label>
        <p class="muted hp-mini" id="retrofitCmsBgNote"></p>
      </form>
    </div>
    <div class="retrofit-cms-split card panel-block">
      <div class="retrofit-cms-iframe-wrap">
        <h4>Live preview</h4>
        <iframe id="retrofitCmsIframe" class="retrofit-cms-iframe" title="Retrofit preview" src="/index.html?cms=retrofit"></iframe>
      </div>
      <div class="retrofit-cms-editor-wrap">
        <h4>Text overrides</h4>
        <div class="retrofit-cms-lang-tabs">
          <button type="button" class="secondary" data-lang="en">English</button>
          <button type="button" class="secondary" data-lang="ur">Urdu</button>
        </div>
        <label class="retrofit-cms-filter"><span>Filter keys</span><input type="search" id="retrofitCmsFilter" placeholder="Search…" /></label>
        <div id="retrofitCmsFields" class="retrofit-cms-fields"></div>
      </div>
    </div>
  `
  sectionBody.innerHTML = ''
  sectionBody.appendChild(root)

  const iframe = root.querySelector('#retrofitCmsIframe')
  const fieldsHost = root.querySelector('#retrofitCmsFields')
  const saveBtn = root.querySelector('#retrofitCmsSave')
  const globalForm = root.querySelector('#retrofitCmsGlobalForm')

  const syncGlobalForm = () => {
    const g = draft.globalStyles || {}
    const form = globalForm
    form.querySelector('[name="backgroundColor"]').value = g.backgroundColor || '#ffffff'
    form.querySelector('[name="textColor"]').value = g.textColor || '#1d2530'
    const tr = typeof g.transparency === 'number' ? g.transparency : 1
    form.querySelector('[name="transparency"]').value = String(Math.round(tr * 100))
    form.querySelector('[name="isVideoEnabled"]').checked = Boolean(g.isVideoEnabled)
    root.querySelector('#retrofitCmsBgNote').textContent = g.backgroundImage
      ? `Image: ${g.backgroundImage.slice(0, 80)}${g.backgroundImage.length > 80 ? '…' : ''}`
      : 'No background image URL.'
  }

  const pullGlobal = () => {
    const form = globalForm
    const tr = Number(form.querySelector('[name="transparency"]').value)
    draft.globalStyles = {
      ...(draft.globalStyles || {}),
      backgroundColor: form.querySelector('[name="backgroundColor"]').value,
      textColor: form.querySelector('[name="textColor"]').value,
      transparency: Number.isFinite(tr) ? Math.min(1, Math.max(0, tr / 100)) : 1,
      isVideoEnabled: form.querySelector('[name="isVideoEnabled"]').checked,
      backgroundImage: draft.globalStyles?.backgroundImage || '',
      backgroundVideo: draft.globalStyles?.backgroundVideo || '',
    }
  }

  const renderFields = () => {
    fieldsHost.innerHTML = ''
    const ov = draft.textOverrides?.[langTab] || {}
    const q = filter.trim().toLowerCase()
    keys.forEach((key) => {
      if (q && !key.toLowerCase().includes(q)) return
      const row = document.createElement('label')
      row.className = 'retrofit-cms-field'
      const val = ov[key] != null ? String(ov[key]) : ''
      row.innerHTML = `<span>${escapeHtml(key)}</span><textarea data-key="${escapeHtml(key)}" rows="2">${escapeHtml(val)}</textarea>`
      row.querySelector('textarea').addEventListener('input', (ev) => {
        if (!draft.textOverrides) draft.textOverrides = { en: {}, ur: {} }
        if (!draft.textOverrides[langTab]) draft.textOverrides[langTab] = {}
        draft.textOverrides[langTab][key] = ev.target.value
      })
      fieldsHost.appendChild(row)
    })
  }

  root.querySelectorAll('[data-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      pullGlobal()
      langTab = btn.getAttribute('data-lang') || 'en'
      root.querySelectorAll('[data-lang]').forEach((b) => b.classList.toggle('primary', b.getAttribute('data-lang') === langTab))
      renderFields()
    })
  })
  root.querySelector('[data-lang="en"]')?.classList.add('primary')

  root.querySelector('#retrofitCmsFilter').addEventListener('input', (ev) => {
    filter = ev.target.value
    renderFields()
  })

  syncGlobalForm()
  renderFields()

  globalForm.querySelectorAll('input, select').forEach((el) => {
    if (el.name === 'globalBackgroundImage' || el.name === 'globalBackgroundVideo') return
    el.addEventListener('change', () => {
      pullGlobal()
    })
    el.addEventListener('input', () => {
      pullGlobal()
    })
  })

  root.querySelector('#retrofitCmsReloadPreview').onclick = () => {
    iframe.src = `/index.html?cms=retrofit&cv=${encodeURIComponent(String(Date.now()))}`
  }

  root.querySelector('#retrofitCmsReset').onclick = async () => {
    if (!window.confirm('Reset all Retrofit CMS data to static defaults?')) return
    try {
      setButtonLoading(root.querySelector('#retrofitCmsReset'), true)
      await api('/api/admin/cms/retrofit/reset', { method: 'POST', body: JSON.stringify({}) })
      showToast('Reset to defaults.', 'success')
      draft = await api('/api/cms/retrofit')
      syncGlobalForm()
      renderFields()
      iframe.src = `/index.html?cms=retrofit&cv=${encodeURIComponent(String(Date.now()))}`
      try {
        const ch = new BroadcastChannel('r360-retrofit-cms')
        ch.postMessage({ type: 'reset' })
        ch.close()
      } catch {
        /* */
      }
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Reset failed', 'error')
    } finally {
      setButtonLoading(root.querySelector('#retrofitCmsReset'), false)
    }
  }

  saveBtn.onclick = async () => {
    pullGlobal()
    const config = {
      pages: draft.pages || [],
      textOverrides: draft.textOverrides || { en: {}, ur: {} },
      globalStyles: {
        backgroundColor: draft.globalStyles?.backgroundColor || '',
        backgroundImage: draft.globalStyles?.backgroundImage || '',
        backgroundVideo: draft.globalStyles?.backgroundVideo || '',
        isVideoEnabled: Boolean(draft.globalStyles?.isVideoEnabled),
        textColor: draft.globalStyles?.textColor || '',
        transparency:
          typeof draft.globalStyles?.transparency === 'number' ? draft.globalStyles.transparency : 1,
      },
    }
    const fd = new FormData()
    fd.append('config', JSON.stringify(config))
    const img = globalForm.querySelector('[name="globalBackgroundImage"]')?.files?.[0]
    const vid = globalForm.querySelector('[name="globalBackgroundVideo"]')?.files?.[0]
    if (img) fd.append('globalBackgroundImage', img)
    if (vid) fd.append('globalBackgroundVideo', vid)
    try {
      setButtonLoading(saveBtn, true)
      await apiForm('/api/admin/cms/retrofit', fd, 'POST')
      showToast('Retrofit CMS saved.', 'success')
      draft = await api('/api/cms/retrofit')
      syncGlobalForm()
      try {
        const ch = new BroadcastChannel('r360-retrofit-cms')
        ch.postMessage({ type: 'updated' })
        ch.close()
      } catch {
        /* */
      }
      iframe.src = `/index.html?cms=retrofit&cv=${encodeURIComponent(draft.updatedAt || String(Date.now()))}`
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Save failed', 'error')
    } finally {
      setButtonLoading(saveBtn, false)
    }
  }
}
