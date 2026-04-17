/**
 * Retrofit Guide CMS: full visual editor loads the public app in an iframe (?adminEdit=1).
 * All editing is inline inside the app — no form panels here.
 */

export async function renderRetrofitCmsSection({
  sectionBody,
  api,
  apiForm: _apiForm,
  showToast,
  setButtonLoading: _setButtonLoading,
  setError,
}) {
  sectionBody.innerHTML = ''

  const root = document.createElement('div')
  root.className = 'retrofit-admin-visual-root'
  root.innerHTML = `
    <div class="card panel-block retrofit-admin-visual-intro">
      <h3>Retrofit Guide (visual editor)</h3>
      <p class="muted">
        The preview below is the real app in edit mode. Click any highlighted control or label to edit.
        Use the toolbar inside the preview to save, reset, switch language, or move between pages.
      </p>
      <p class="muted hp-mini">
        Opens <code>/index.html?cms=retrofit&amp;adminEdit=1</code> — same bundle and styles as production.
      </p>
    </div>
    <div class="retrofit-admin-visual-frame-wrap">
      <iframe
        class="retrofit-admin-visual-iframe"
        title="Retrofit Guide visual editor"
        src="/index.html?cms=retrofit&adminEdit=1"
      ></iframe>
    </div>
  `
  sectionBody.appendChild(root)

  const iframe = root.querySelector('iframe')

  const onMsg = (ev) => {
    if (ev.origin !== window.location.origin) return
    const d = ev.data
    if (d && d.type === 'r360-retrofit-cms-toast' && typeof d.message === 'string') {
      showToast(d.message, d.level === 'error' ? 'error' : 'success')
    }
  }
  window.addEventListener('message', onMsg)

  iframe.addEventListener('load', () => {
    try {
      iframe.contentWindow?.postMessage({ type: 'r360-retrofit-cms-parent-ready' }, window.location.origin)
    } catch {
      /* */
    }
  })

  root._cleanup = () => window.removeEventListener('message', onMsg)

  try {
    await api('/api/cms/retrofit')
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Could not reach Retrofit CMS API.'
    setError(msg)
    showToast(msg, 'error')
  }
}
