/**
 * Admin UI feedback: toasts + button loading (no API changes).
 */

const TOAST_TTL_MS = 4200
const MAX_TOASTS = 5

let toastRoot = null

function ensureToastRoot() {
  if (toastRoot?.isConnected) return toastRoot
  toastRoot = document.getElementById('toastHost')
  if (!toastRoot) {
    toastRoot = document.createElement('div')
    toastRoot.id = 'toastHost'
    toastRoot.className = 'toast-host'
    toastRoot.setAttribute('aria-live', 'polite')
    document.body.appendChild(toastRoot)
  }
  return toastRoot
}

/**
 * @param {string} message
 * @param {'success' | 'error' | 'info'} [type]
 */
export function showToast(message, type = 'info') {
  try {
    const root = ensureToastRoot()
    const text = String(message ?? '').trim() || (type === 'error' ? 'Something went wrong' : 'Action completed successfully')
    const el = document.createElement('div')
    el.className = `toast toast--${type}`
    el.setAttribute('role', 'status')
    el.textContent = text
    root.appendChild(el)
    while (root.children.length > MAX_TOASTS) {
      root.removeChild(root.firstChild)
    }
    requestAnimationFrame(() => el.classList.add('toast--visible'))
    window.setTimeout(() => {
      el.classList.remove('toast--visible')
      window.setTimeout(() => el.remove(), 280)
    }, TOAST_TTL_MS)
  } catch {
    // Fallback: never block UI
    try {
      console.info('[admin-toast]', type, message)
    } catch {
      /* ignore */
    }
  }
}

/**
 * @param {HTMLButtonElement | null | undefined} button
 * @param {boolean} loading
 * @param {string} [restoreHtml] — pass original innerHTML when turning off
 */
export function setButtonLoading(button, loading, restoreHtml) {
  if (!button || !(button instanceof HTMLButtonElement)) return
  if (loading) {
    if (!button.dataset.adminLoading) {
      button.dataset.adminOriginalHtml = button.innerHTML
    }
    button.dataset.adminLoading = '1'
    button.disabled = true
    button.setAttribute('aria-busy', 'true')
    button.classList.add('is-loading')
    button.innerHTML =
      '<span class="btn-loading-inner" aria-hidden="true"><span class="btn-spinner"></span><span>Working…</span></span>'
  } else {
    button.disabled = false
    button.removeAttribute('aria-busy')
    button.classList.remove('is-loading')
    delete button.dataset.adminLoading
    const orig = restoreHtml ?? button.dataset.adminOriginalHtml
    if (orig !== undefined) {
      button.innerHTML = orig
    }
    delete button.dataset.adminOriginalHtml
  }
}

/**
 * Runs an async function with optional button loading + toasts.
 * @template T
 * @param {HTMLButtonElement | null | undefined} button
 * @param {() => Promise<T>} fn
 * @param {{ successMessage?: string, errorMessage?: string, showSuccess?: boolean }} [opts]
 * @returns {Promise<T | undefined>}
 */
export async function runWithFeedback(button, fn, opts = {}) {
  const { successMessage = 'Action completed successfully', errorMessage = 'Something went wrong', showSuccess = true } =
    opts
  setButtonLoading(button, true)
  try {
    const result = await fn()
    if (showSuccess) showToast(successMessage, 'success')
    return result
  } catch (e) {
    const msg = e instanceof Error ? e.message : errorMessage
    showToast(msg, 'error')
    throw e
  } finally {
    setButtonLoading(button, false)
  }
}
