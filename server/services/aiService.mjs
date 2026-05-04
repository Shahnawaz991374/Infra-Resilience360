/**
 * Central OpenAI chat path for the Node server. Keys are read at call time (after dotenv in index.mjs).
 * Never import this module from the browser — keys stay server-side only.
 */
import OpenAI from 'openai'

const normalizeApiKey = (rawKey) => String(rawKey ?? '').trim().replace(/^['"]|['"]$/g, '')

const parseApiKeyList = (rawValue) =>
  String(rawValue ?? '')
    .split(',')
    .map((key) => normalizeApiKey(key))
    .filter(Boolean)

const isPlaceholderApiKey = (key) => /^(sk-your|your-api-key|replace-with)/i.test(String(key ?? '').trim())

const sanitizeApiKeys = (keys) => keys.filter((key) => !isPlaceholderApiKey(key))

export function resolveOpenAiKeys() {
  const multiKeys = sanitizeApiKeys(parseApiKeyList(process.env.OPENAI_API_KEYS))
  const singleKey = normalizeApiKey(process.env.OPENAI_API_KEY)
  const hasValidSingle = Boolean(singleKey && !isPlaceholderApiKey(singleKey))
  if (multiKeys.length > 0) {
    if (hasValidSingle && !multiKeys.includes(singleKey)) {
      return [...multiKeys, singleKey]
    }
    return multiKeys
  }
  return hasValidSingle ? [singleKey] : []
}

/** Fails fast when OpenAI is required but no usable key is configured. */
export function assertOpenAiKeyConfigured() {
  const keys = resolveOpenAiKeys()
  if (keys.length === 0) {
    throw new Error(
      'Missing OPENAI_API_KEY. Set OPENAI_API_KEY (or comma-separated OPENAI_API_KEYS) in the server environment.',
    )
  }
}

const getErrorStatus = (error) =>
  typeof error === 'object' && error !== null && 'status' in error && typeof error.status === 'number'
    ? error.status
    : undefined

const isOpenAiAuthError = (error) => {
  const message = error instanceof Error ? error.message : String(error ?? '')
  const status = getErrorStatus(error)
  return (
    status === 401 ||
    status === 403 ||
    /incorrect api key|invalid api key|unauthorized|authentication/i.test(message)
  )
}

const withPromiseTimeout = async (promise, timeoutMs, label) => {
  let timer = null
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(new Error(`${label} timed out after ${Math.round(timeoutMs / 1000)}s`)),
          timeoutMs,
        )
      }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

let currentKeyIndex = 0
const clientCache = new Map()

function getClientForKey(apiKey) {
  if (!clientCache.has(apiKey)) {
    clientCache.set(apiKey, new OpenAI({ apiKey }))
  }
  return clientCache.get(apiKey)
}

function rotateToNextKey(keys) {
  if (keys.length > 1) {
    currentKeyIndex = (currentKeyIndex + 1) % keys.length
    console.log(`[openai] Rotated to API key ${currentKeyIndex + 1}/${keys.length}`)
  }
  return keys[currentKeyIndex] ?? keys[0]
}

const defaultChatTimeoutMs = () => {
  const n = Number(process.env.AI_OPENAI_REQUEST_TIMEOUT_MS ?? process.env.AI_PROVIDER_REQUEST_TIMEOUT_MS ?? 15_000)
  return Number.isFinite(n) && n >= 5_000 ? Math.min(120_000, n) : 15_000
}

/** OpenAI chat completion with JSON mode, timeout, and optional multi-key rotation. */
export async function openaiChatCompletionText({
  messages,
  model,
  temperature = 0.2,
  timeoutMs = defaultChatTimeoutMs(),
  responseFormatJsonObject = true,
  onRotatedKey,
}) {
  assertOpenAiKeyConfigured()
  const keys = resolveOpenAiKeys()
  let key = keys[currentKeyIndex] ?? keys[0]
  let client = getClientForKey(key)

  const runOnce = async () => {
    const payload = {
      model,
      temperature,
      messages,
      ...(responseFormatJsonObject ? { response_format: { type: 'json_object' } } : {}),
    }
    const completion = await withPromiseTimeout(
      client.chat.completions.create(payload),
      timeoutMs,
      'OpenAI text generation',
    )
    const text = completion.choices?.[0]?.message?.content ?? ''
    if (!String(text).trim()) {
      throw new Error('OpenAI returned an empty response')
    }
    return text
  }

  try {
    const text = await runOnce()
    if (String(process.env.AI_DEBUG_RAW ?? '').toLowerCase() === '1' || process.env.AI_DEBUG_RAW === 'true') {
      console.log('[ai] RAW RESPONSE (truncated):', String(text).substring(0, 2000))
    }
    return text
  } catch (error) {
    const status = getErrorStatus(error)
    if ((status === 429 || isOpenAiAuthError(error)) && keys.length > 1) {
      key = rotateToNextKey(keys)
      client = getClientForKey(key)
      onRotatedKey?.(key)
      const text = await runOnce()
      if (String(process.env.AI_DEBUG_RAW ?? '').toLowerCase() === '1' || process.env.AI_DEBUG_RAW === 'true') {
        console.log('[ai] RAW RESPONSE after key rotation (truncated):', String(text).substring(0, 2000))
      }
      return text
    }
    throw error
  }
}

/**
 * Convenience wrapper: single user prompt + Pakistan civil-engineering JSON system prompt.
 */
export async function generateOpenAiJsonFromPrompt(userPrompt, options = {}) {
  const model = String(options.model ?? 'gpt-4o-mini').trim() || 'gpt-4o-mini'
  const temperature = typeof options.temperature === 'number' ? options.temperature : 0.3
  const system =
    options.system ??
    'You are an expert civil engineer in Pakistan. Return ONLY valid JSON. No explanation, no markdown, no text outside the JSON object.'
  const messages = [
    { role: 'system', content: system },
    { role: 'user', content: String(userPrompt ?? '') },
  ]
  return openaiChatCompletionText({
    messages,
    model,
    temperature,
    timeoutMs: options.timeoutMs,
    onRotatedKey: options.onRotatedKey,
    responseFormatJsonObject: options.responseFormatJsonObject !== false,
  })
}
