import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

export const DEFAULT_SITE_URL = 'https://s3.ink'

export function dshHome() {
  const env = process.env.DSH_HOME
  if (typeof env === 'string' && env.trim() !== '') return resolve(env.trim())
  return join(homedir(), '.dsh')
}

export function dataDir(config) {
  if (config?.dataDir) return resolve(String(config.dataDir))
  return join(dshHome(), 'newapi-pricing')
}

export function normalizeSiteUrl(raw) {
  const text = String(raw ?? '').trim()
  if (!text) return ''
  const withProto = /^https?:\/\//i.test(text) ? text : `https://${text}`
  try {
    const url = new URL(withProto)
    let pathname = url.pathname.replace(/\/+$/, '')
    pathname = pathname.replace(/\/(v1beta|v1|api)$/i, '')
    return `${url.protocol}//${url.host}${pathname}`
  } catch {
    return ''
  }
}

export function rootDomain(hostOrUrl) {
  try {
    const u = new URL(hostOrUrl.includes('://') ? hostOrUrl : `https://${hostOrUrl}`)
    const parts = u.hostname.toLowerCase().split('.').filter(Boolean)
    if (parts.length <= 2) return parts.join('.')
    return parts.slice(-2).join('.')
  } catch {
    return ''
  }
}

export function sitesMatch(a, b) {
  const na = normalizeSiteUrl(a)
  const nb = normalizeSiteUrl(b)
  if (!na || !nb) return false
  if (na === nb) return true
  try {
    const ha = new URL(na).hostname.toLowerCase()
    const hb = new URL(nb).hostname.toLowerCase()
    if (ha === hb) return true
    // Only match a host with its own subdomains. Public-suffix siblings such as
    // a.github.io / b.github.io or foo.com.cn / bar.com.cn must not match, or a
    // saved key for one site would be sent to another site.
    return ha.endsWith(`.${hb}`) || hb.endsWith(`.${ha}`)
  } catch {
    return false
  }
}

export function maskSecret(secret) {
  const s = String(secret ?? '').trim()
  if (!s) return ''
  if (s.length <= 10) return '***'
  return `${s.slice(0, 5)}…${s.slice(-4)}`
}

export function loadSettings(dir) {
  const file = join(dir, 'settings.json')
  try {
    if (!existsSync(file)) return {}
    const parsed = JSON.parse(readFileSync(file, 'utf8'))
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

export function saveSettings(dir, data) {
  mkdirSync(dir, { recursive: true })
  const file = join(dir, 'settings.json')
  writeFileSync(file, JSON.stringify(data, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 })
}

export function loadSecrets(dir) {
  const file = join(dir, 'secrets.json')
  try {
    if (!existsSync(file)) return {}
    const parsed = JSON.parse(readFileSync(file, 'utf8'))
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

export function saveSecrets(dir, data) {
  mkdirSync(dir, { recursive: true })
  const file = join(dir, 'secrets.json')
  writeFileSync(file, JSON.stringify(data, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 })
}

export function resolveRuntimeConfig(rawConfig = {}) {
  const defaultSiteUrl = normalizeSiteUrl(rawConfig.defaultSiteUrl) || DEFAULT_SITE_URL
  const dir = dataDir(rawConfig)
  const saved = loadSettings(dir)
  const activeSiteUrl = normalizeSiteUrl(saved.activeSiteUrl) || defaultSiteUrl
  const savedSites = Array.isArray(saved.savedSites) ? saved.savedSites.filter((s) => s && normalizeSiteUrl(s.siteUrl)) : []
  if (!savedSites.some((s) => sitesMatch(s.siteUrl, defaultSiteUrl))) {
    savedSites.unshift({ id: 'default-s3', label: 'S3AI 默认站', siteUrl: defaultSiteUrl })
  }
  return {
    dataDir: dir,
    defaultSiteUrl,
    activeSiteUrl,
    activeProviderId: typeof saved.activeProviderId === 'string' ? saved.activeProviderId : 'auto',
    preferDshKey: saved.preferDshKey !== false,
    savedSites,
    requestTimeoutMs: Number(rawConfig.requestTimeoutMs) > 0 ? Number(rawConfig.requestTimeoutMs) : 15000,
  }
}

async function resolveCredentialRef(ctx, ref, inlineKey) {
  if (typeof inlineKey === 'string' && inlineKey.trim() !== '') {
    return { value: inlineKey.trim(), source: 'inline-config' }
  }
  if (typeof ref !== 'string' || ref.trim() === '') return null
  const credentials = typeof ctx?.get === 'function' ? ctx.get('credentials') : undefined
  if (credentials && typeof credentials.resolve === 'function') {
    try {
      const hit = await credentials.resolve(ref.trim())
      if (hit && typeof hit.value === 'string' && hit.value.trim() !== '') {
        return { value: hit.value.trim(), source: `credentials:${ref.trim()}` }
      }
    } catch {
      // ignore missing ref
    }
  }
  const envVal = process.env[ref.trim()]
  if (typeof envVal === 'string' && envVal.trim() !== '') {
    return { value: envVal.trim(), source: `env:${ref.trim()}` }
  }
  return null
}

/**
 * 自动发现 DSH 中配置的模型 Provider（如 @deepseek-ai/dsh-llm-pi-ai 里的 s3ai-auto）。
 */
export async function discoverDshProviders(ctx) {
  const discovered = []
  const seen = new Set()

  const entries = typeof ctx?.loader?.entries === 'function' ? [...ctx.loader.entries()] : []
  for (const entry of entries) {
    if (entry?.disabled) continue
    const cfg = entry?.options?.config
    const providers = cfg?.providers
    if (!providers || typeof providers !== 'object') continue
    for (const [providerId, profile] of Object.entries(providers)) {
      if (!profile || typeof profile !== 'object') continue
      const rawUrl = profile.baseURL || profile.baseUrl || ''
      const siteUrl = normalizeSiteUrl(rawUrl)
      if (!siteUrl) continue
      const dedupeKey = `${entry.options?.id || entry.options?.name}:${providerId}`
      if (seen.has(dedupeKey)) continue
      seen.add(dedupeKey)
      const resolved = await resolveCredentialRef(ctx, profile.apiKeyEnv, profile.apiKey)
      discovered.push({
        id: providerId,
        entryId: entry.options?.id || '',
        pluginName: entry.options?.name || '',
        baseURL: rawUrl,
        siteUrl,
        apiKeyEnv: profile.apiKeyEnv || null,
        hasKey: Boolean(resolved?.value),
        keySource: resolved?.source || null,
        keyPreview: resolved?.value ? maskSecret(resolved.value) : '',
        modelCount: Array.isArray(profile.models) ? profile.models.length : 0,
        _apiKey: resolved?.value || '',
      })
    }
  }
  return discovered
}

export function publicProviderInfo(p) {
  if (!p) return null
  return {
    id: p.id,
    entryId: p.entryId,
    pluginName: p.pluginName,
    baseURL: p.baseURL,
    siteUrl: p.siteUrl,
    apiKeyEnv: p.apiKeyEnv,
    hasKey: p.hasKey,
    keySource: p.keySource,
    keyPreview: p.keyPreview,
    modelCount: p.modelCount,
  }
}

/**
 * 解析当前目标站点与可用鉴权凭证。
 * 优先级：
 *   - 显式传入的 overrides.apiKey
 *   - 若 preferDshKey 为 true：匹配该站点的 DSH Provider Key -> 手动保存的站点 Key
 *   - 若 preferDshKey 为 false：手动保存的站点 Key -> 匹配该站点的 DSH Provider Key
 */
export async function resolveEffectiveTarget(ctx, config, overrides = {}) {
  const providers = await discoverDshProviders(ctx)
  let selectedProvider = null
  if (overrides.providerId && overrides.providerId !== 'auto' && overrides.providerId !== '__custom__') {
    selectedProvider = providers.find((p) => p.id === overrides.providerId) || null
  } else if (!overrides.siteUrl && config.activeProviderId && config.activeProviderId !== 'auto' && config.activeProviderId !== '__custom__') {
    selectedProvider = providers.find((p) => p.id === config.activeProviderId) || null
  }

  const siteUrl = normalizeSiteUrl(overrides.siteUrl)
    || selectedProvider?.siteUrl
    || config.activeSiteUrl
    || config.defaultSiteUrl

  const matchedProvider = selectedProvider || providers.find((p) => sitesMatch(p.siteUrl, siteUrl) && p.hasKey) || providers.find((p) => sitesMatch(p.siteUrl, siteUrl)) || null

  const secrets = loadSecrets(config.dataDir)
  const siteSecrets = secrets[siteUrl] || Object.entries(secrets).find(([k]) => sitesMatch(k, siteUrl))?.[1] || {}

  let apiKey = ''
  let keySource = 'none'

  if (typeof overrides.apiKey === 'string' && overrides.apiKey.trim() !== '') {
    apiKey = overrides.apiKey.trim()
    keySource = 'override'
  } else if (config.preferDshKey) {
    if (matchedProvider?._apiKey) {
      apiKey = matchedProvider._apiKey
      keySource = `dsh-provider:${matchedProvider.id}`
    } else if (siteSecrets.apiKey) {
      apiKey = siteSecrets.apiKey
      keySource = 'saved-key'
    }
  } else {
    if (siteSecrets.apiKey) {
      apiKey = siteSecrets.apiKey
      keySource = 'saved-key'
    } else if (matchedProvider?._apiKey) {
      apiKey = matchedProvider._apiKey
      keySource = `dsh-provider:${matchedProvider.id}`
    }
  }

  // 如果站点是 api.s3.ink，保留它作为 apiBaseUrl，同时计算可能的网页根域名（如 s3.ink）作回退
  let webSiteUrl = siteUrl
  try {
    const u = new URL(siteUrl)
    if (u.hostname.startsWith('api.')) {
      const p = u.pathname === '/' ? '' : u.pathname.replace(/\/+$/, '')
      webSiteUrl = `${u.protocol}//${u.hostname.slice(4)}${p}`
    }
  } catch {}

  return {
    siteUrl,
    webSiteUrl,
    apiKey,
    keySource,
    keyPreview: apiKey ? maskSecret(apiKey) : '',
    userId: String(overrides.userId ?? siteSecrets.userId ?? '').trim(),
    accessToken: String(overrides.accessToken ?? siteSecrets.accessToken ?? '').trim(),
    cookie: String(overrides.cookie ?? siteSecrets.cookie ?? '').trim(),
    username: String(siteSecrets.username ?? '').trim(),
    authMode: siteSecrets.accessToken ? (siteSecrets.authMode || 'access_token') : (siteSecrets.cookie ? 'cookie' : 'none'),
    matchedProvider: publicProviderInfo(matchedProvider),
    providers: providers.map(publicProviderInfo),
  }
}
