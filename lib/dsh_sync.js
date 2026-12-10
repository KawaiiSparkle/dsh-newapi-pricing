import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { loadBenchmarks, matchModelBenchmark, normalizeModelKey } from './benchmarks.js'
import { normalizeSiteUrl } from './config.js'
import { fetchAggregatedPricing, fetchUserTokens, mutateUserToken, revealUserTokenKey } from './newapi.js'
import { recommendDriverModels } from './recommender.js'

const MODELS_DEV_URL = 'https://models.dev/api.json'
const MODELS_DEV_TTL_MS = 12 * 60 * 60 * 1000
const THINKING_LEVELS = new Set(['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'])
const CRED_REF_RE = /^[A-Za-z_][A-Za-z0-9_]*$/
const SUPPORTED_APIS = new Set([
  'openai-completions',
  'openai-responses',
  'anthropic-messages',
  'google-generative-ai',
])

function isChatCapableModel(m) {
  if (!m) return false
  const eps = m.supportedEndpoints || []
  if (eps.length > 0 && !eps.some((e) => /openai|anthropic|gemini|chat|responses/i.test(e))) return false
  if (/image|tts|asr|diarize|embedding|bge-|whisper|dall-e|banana|lyria|veo|sora|seedream/i.test(m.modelName)) return false
  return m.price?.quotaType !== 'per_call'
}

export function sanitizeProviderId(raw) {
  let s = String(raw || '').trim().toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '')
  if (!s) s = 'newapi-relay'
  return s
}

export function deriveApiKeyEnv(providerId) {
  let s = String(providerId || 'newapi').toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '')
  if (!s || !/^[A-Z_]/.test(s)) s = 'NEWAPI_' + s
  if (!s.endsWith('_API_KEY')) s = s + '_API_KEY'
  return s
}

export function defaultBaseUrlForApi(siteUrl, api = 'openai-completions') {
  const clean = normalizeSiteUrl(siteUrl) || String(siteUrl || '').replace(/\/+$/, '')
  if (api === 'anthropic-messages') return clean
  if (api === 'google-generative-ai') return clean + '/v1beta'
  return clean + '/v1'
}

function modelLookupKeys(name) {
  const base = normalizeModelKey(name)
  if (!base) return []
  const out = new Set([base])
  const stripped = base.replace(/-(c|fast|preview|abliterated|instruct|chat|thinking|reasoning|high|medium|low|xhigh|max|minimal|free)$/g, '')
  if (stripped) out.add(stripped)
  const stripped2 = stripped.replace(/-(c|fast|preview|abliterated|instruct|chat|thinking|reasoning|high|medium|low|xhigh|max|minimal|free)$/g, '')
  if (stripped2) out.add(stripped2)
  for (const k of [...out]) {
    out.add(k.replace(/(\d)\.(\d)/g, '$1-$2'))
    out.add(k.replace(/(\d)-(\d)/g, '$1.$2'))
  }
  return [...out].filter(Boolean)
}

export async function loadModelsDevCatalog(dataDir, { forceRefresh = false, timeoutMs = 15000 } = {}) {
  const cacheFile = join(dataDir, 'models-dev-cache.json')
  if (!forceRefresh && existsSync(cacheFile)) {
    try {
      const cached = JSON.parse(readFileSync(cacheFile, 'utf8'))
      if (cached && cached.fetchedAt && (Date.now() - Date.parse(cached.fetchedAt) < MODELS_DEV_TTL_MS)) {
        return { ...cached, fromCache: true }
      }
    } catch {}
  }

  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    const res = await fetch(MODELS_DEV_URL, {
      signal: controller.signal,
      headers: { 'user-agent': 'dsh-newapi-pricing/models-dev' },
    })
    clearTimeout(timer)
    if (!res.ok) throw new Error('HTTP ' + res.status)
    const raw = await res.json()

    const byKey = {}
    const preferredOrder = ['deepseek', 'openai', 'anthropic', 'google', 'xai', 'moonshotai', 'zhipuai', 'alibaba', 'qwen', 'minimax', 'stepfun', 'opencode', 'openrouter']
    const providerEntries = Object.entries(raw || {}).sort(([a], [b]) => {
      const ia = preferredOrder.indexOf(a)
      const ib = preferredOrder.indexOf(b)
      if (ia !== -1 && ib !== -1) return ia - ib
      if (ia !== -1) return -1
      if (ib !== -1) return 1
      return a.localeCompare(b)
    })

    for (const [provId, prov] of providerEntries) {
      const models = prov?.models
      if (!models || typeof models !== 'object') continue
      for (const [mId, m] of Object.entries(models)) {
        if (!m || typeof m !== 'object') continue
        const efforts = []
        if (Array.isArray(m.reasoning_options)) {
          for (const opt of m.reasoning_options) {
            if (opt?.type === 'effort' && Array.isArray(opt.values)) {
              for (const v of opt.values) efforts.push(String(v).toLowerCase())
            }
          }
        }
        const inputMods = Array.isArray(m.modalities?.input) ? m.modalities.input : []
        const entry = {
          provider: provId,
          id: mId,
          name: m.name || mId,
          contextWindow: Number.isInteger(m.limit?.context) && m.limit.context > 0 ? m.limit.context : null,
          maxTokens: Number.isInteger(m.limit?.output) && m.limit.output > 0 ? m.limit.output : null,
          supportsImage: inputMods.includes('image'),
          reasoning: Boolean(m.reasoning),
          efforts: [...new Set(efforts)],
          toolCall: m.tool_call !== false,
        }
        for (const k of modelLookupKeys(m.canonical_model_id || mId)) {
          const prev = byKey[k]
          if (!prev || (entry.efforts.length > prev.efforts.length) || (!prev.contextWindow && entry.contextWindow)) {
            byKey[k] = entry
          }
        }
      }
    }

    const payload = {
      fetchedAt: new Date().toISOString(),
      count: Object.keys(byKey).length,
      byKey,
    }
    try {
      mkdirSync(dataDir, { recursive: true })
      writeFileSync(cacheFile, JSON.stringify(payload), 'utf8')
    } catch {}
    return { ...payload, fromCache: false }
  } catch (err) {
    return { fetchedAt: null, count: 0, byKey: {}, error: err?.message || String(err), fromCache: false }
  }
}

function matchModelsDev(modelName, catalog) {
  for (const k of modelLookupKeys(modelName)) {
    if (catalog?.byKey?.[k]) return catalog.byKey[k]
  }
  return null
}

function normalizeEffortsObject(rawEfforts) {
  if (!rawEfforts || rawEfforts.length === 0) return undefined
  const out = {}
  for (const lvl of rawEfforts) {
    const lower = String(lvl || '').toLowerCase()
    if (lower === 'none' || lower === 'off') {
      out.off = lower === 'none' ? 'none' : null
    } else if (THINKING_LEVELS.has(lower)) {
      out[lower] = lower
    }
  }
  const hasNonOff = Object.keys(out).some((k) => k !== 'off')
  return hasNonOff ? out : undefined
}

function inferFamilyDefaults(modelName) {
  const n = String(modelName || '').toLowerCase()
  if (/gpt-6/.test(n)) {
    return { contextWindow: 1050000, maxTokens: 128000, supportsImage: true, efforts: ['low', 'medium', 'high', 'xhigh', 'max'] }
  }
  if (/gpt-5|o3|o4/.test(n)) {
    return { contextWindow: /mini|nano/.test(n) ? 400000 : 1050000, maxTokens: 128000, supportsImage: true, efforts: ['low', 'medium', 'high', 'xhigh'] }
  }
  if (/claude-(opus|sonnet|fable|haiku)-(4|5)/.test(n) || /claude-.*(4|5)/.test(n)) {
    return { contextWindow: 1000000, maxTokens: 128000, supportsImage: true, efforts: ['low', 'medium', 'high', 'xhigh', 'max'] }
  }
  if (/gemini-(3|4)/.test(n)) {
    return { contextWindow: 1048576, maxTokens: 65536, supportsImage: true, efforts: ['low', 'medium', 'high'] }
  }
  if (/deepseek-v4/.test(n)) {
    return { contextWindow: 1048576, maxTokens: 384000, supportsImage: true, efforts: ['low', 'high', 'max'] }
  }
  if (/deepseek-r1|deepseek-reasoner/.test(n)) {
    return { contextWindow: 131072, maxTokens: 65536, supportsImage: false, efforts: ['low', 'medium', 'high'] }
  }
  if (/glm-5/.test(n)) {
    return { contextWindow: 1000000, maxTokens: 131072, supportsImage: true, efforts: ['low', 'high', 'max'] }
  }
  if (/qwen4|qwen3\.8/.test(n)) {
    return { contextWindow: 1000000, maxTokens: 131072, supportsImage: true, efforts: ['off', 'low', 'high', 'xhigh'] }
  }
  if (/grok-4/.test(n)) {
    return { contextWindow: 500000, maxTokens: 128000, supportsImage: true, efforts: ['low', 'medium', 'high', 'xhigh'] }
  }
  if (/kimi-k3|minimax-m4|step-5/.test(n)) {
    return { contextWindow: 1000000, maxTokens: 131072, supportsImage: true, efforts: ['low', 'medium', 'high'] }
  }
  return { contextWindow: 262144, maxTokens: 65536, supportsImage: false, efforts: [] }
}

export function buildPiAiModelProfile(modelInfo, benchmarks, modelsDevCatalog, existingEntry = null, overwriteExisting = false) {
  const id = String(modelInfo.modelName || modelInfo.id || '').trim()
  const md = matchModelsDev(id, modelsDevCatalog)
  const bm = matchModelBenchmark(id, benchmarks)
  const fam = inferFamilyDefaults(id)
  const tags = (modelInfo.tags || []).map((t) => String(t).toLowerCase())

  const contextWindow = md?.contextWindow
    || (bm.openRouter?.contextLength > 0 ? bm.openRouter.contextLength : null)
    || fam.contextWindow

  let maxTokens = md?.maxTokens || fam.maxTokens
  if (maxTokens > contextWindow) maxTokens = Math.min(contextWindow, 65536)

  const hasVision = Boolean(
    md?.supportsImage
    || tags.some((t) => /vision|image|multimodal|vl/.test(t))
    || fam.supportsImage,
  )
  const input = hasVision ? ['text', 'image'] : ['text']

  let efforts = normalizeEffortsObject(md?.efforts)
  if (!efforts && (md?.reasoning || bm.openRouter?.supportsReasoning || tags.includes('reasoning') || fam.efforts.length > 0)) {
    efforts = normalizeEffortsObject(fam.efforts.length > 0 ? fam.efforts : ['low', 'medium', 'high'])
  }

  const metaSource = md ? ('models.dev(' + md.provider + ')') : (bm.openRouter ? 'openrouter' : 'family-heuristic')

  if (existingEntry && !overwriteExisting) {
    const merged = { ...existingEntry, id, name: existingEntry.name || id }
    if (!Number.isInteger(merged.contextWindow) || merged.contextWindow <= 0) merged.contextWindow = contextWindow
    if (!Number.isInteger(merged.maxTokens) || merged.maxTokens <= 0) merged.maxTokens = Math.min(maxTokens, merged.contextWindow)
    if (!Array.isArray(merged.input) || merged.input.length === 0) merged.input = input
    if (merged.reasoningEfforts === undefined && efforts) merged.reasoningEfforts = efforts
    return { profile: merged, metaSource }
  }

  const profile = {
    id,
    name: id,
    contextWindow,
    maxTokens,
    input,
    ...(efforts ? { reasoningEfforts: efforts } : {}),
  }
  return { profile, metaSource }
}

function getRequiredServices(ctx) {
  const editor = ctx?.get?.('configEditor')
  const credentials = ctx?.get?.('credentials')
  const agentDefaultModel = ctx?.get?.('agentDefaultModel')
  return { editor, credentials, agentDefaultModel }
}

function findEntryByIdOrName(editor, id, pluginName) {
  if (!editor) return null
  const entries = editor.entries()
  return entries.find((e) => e.options?.id === id)
    || entries.find((e) => e.options?.name === pluginName)
    || null
}

export async function getDshSyncState(ctx) {
  const { editor, credentials, agentDefaultModel } = getRequiredServices(ctx)
  if (!editor) {
    return {
      available: false,
      reason: 'configEditor 服务不可用（当前运行时可能未挂载配置编辑器）',
      providers: [],
      defaultModel: null,
      auxiliaryModels: {},
    }
  }

  const piEntry = findEntryByIdOrName(editor, 'llm-pi-ai', '@deepseek-ai/dsh-llm-pi-ai')
  const rawProviders = piEntry?.options?.config?.providers || {}
  const providers = []
  for (const [id, prof] of Object.entries(rawProviders)) {
    if (!prof || typeof prof !== 'object') continue
    let credInfo = null
    if (prof.apiKeyEnv && credentials && CRED_REF_RE.test(prof.apiKeyEnv)) {
      try { credInfo = await credentials.describe(prof.apiKeyEnv) } catch {}
    }
    providers.push({
      id,
      displayName: prof.displayName || id,
      api: prof.api || 'openai-completions',
      baseURL: prof.baseURL || '',
      apiKeyEnv: prof.apiKeyEnv || '',
      credentialConfigured: credInfo ? credInfo.configured : null,
      credentialMasked: credInfo?.masked || null,
      modelCount: Array.isArray(prof.models) ? prof.models.length : 0,
      modelIds: Array.isArray(prof.models) ? prof.models.map((m) => m.id) : [],
      compat: prof.compat || null,
    })
  }

  let defaultModel = null
  if (agentDefaultModel) {
    try { defaultModel = agentDefaultModel.currentSelection() } catch {}
  } else {
    const defEntry = findEntryByIdOrName(editor, 'agent-default-model', '@deepseek-ai/dsh-agent-default-model')
    if (defEntry?.options?.config) {
      defaultModel = {
        provider: defEntry.options.config.provider || '',
        model: defEntry.options.config.model || '',
        ...(defEntry.options.config.reasoningEffort ? { reasoningEffort: defEntry.options.config.reasoningEffort } : {}),
      }
    }
  }

  const titleEntry = findEntryByIdOrName(editor, 'optional-session-title-all-prompts', '@deepseek-ai/dsh-session-title-all-prompts-llm')
  const sidebarEntry = findEntryByIdOrName(editor, 'better-sidebar', 'dsh-better-sidebar')

  return {
    available: true,
    hasCredentialsService: Boolean(credentials),
    hasDefaultModelService: Boolean(agentDefaultModel || findEntryByIdOrName(editor, 'agent-default-model', '@deepseek-ai/dsh-agent-default-model')),
    piAiEntryPresent: Boolean(piEntry),
    providers,
    defaultModel,
    auxiliaryModels: {
      sessionTitle: titleEntry?.options?.config
        ? { provider: titleEntry.options.config.provider || '', model: titleEntry.options.config.model || '' }
        : null,
      gitCommit: sidebarEntry?.options?.config?.pluginSettings?.git?.commitModel
        ? { commitModel: sidebarEntry.options.config.pluginSettings.git.commitModel }
        : null,
    },
  }
}

export async function previewDshSync(ctx, config, target, options = {}) {
  const syncState = await getDshSyncState(ctx)
  if (!syncState.available) throw new Error(syncState.reason)
  if (!syncState.piAiEntryPresent) throw new Error('当前 Profile 中未找到 @deepseek-ai/dsh-llm-pi-ai 配置项')

  const { editor, credentials } = getRequiredServices(ctx)
  const piEntry = findEntryByIdOrName(editor, 'llm-pi-ai', '@deepseek-ai/dsh-llm-pi-ai')
  const existingProviders = piEntry?.options?.config?.providers || {}

  let hostSlug = 'newapi'
  try {
    hostSlug = new URL(target.siteUrl).hostname.replace(/\./g, '-')
  } catch {}
  const providerId = sanitizeProviderId(
    options.providerId && options.providerId !== 'auto'
      ? options.providerId
      : (target.matchedProvider?.id || hostSlug),
  )

  const existingProvider = existingProviders[providerId] || null
  const api = SUPPORTED_APIS.has(options.api)
    ? options.api
    : (existingProvider?.api || 'openai-completions')
  const baseURL = String(options.baseURL || existingProvider?.baseURL || defaultBaseUrlForApi(target.siteUrl, api)).trim()

  let apiKeyEnv = String(options.apiKeyEnv || existingProvider?.apiKeyEnv || deriveApiKeyEnv(providerId)).trim()
  if (!CRED_REF_RE.test(apiKeyEnv)) {
    throw new Error('凭证变量名 "' + apiKeyEnv + '" 不合法，必须符合 POSIX 变量格式 [A-Za-z_][A-Za-z0-9_]*')
  }

  let credDesc = null
  if (credentials) {
    try { credDesc = await credentials.describe(apiKeyEnv) } catch {}
  }

  const selectionMode = options.selectionMode || 'recommended'
  const mode = options.mode === 'replace' ? 'replace' : 'merge'
  const overwriteExisting = Boolean(options.overwriteExisting)
  const limit = Math.min(100, Math.max(1, Number(options.limit) || 12))

  const [overview, benchmarks, modelsDev] = await Promise.all([
    fetchAggregatedPricing(target, { group: options.group || '', includeBalance: false }, config.requestTimeoutMs),
    loadBenchmarks(config.dataDir, { timeoutMs: config.requestTimeoutMs }),
    loadModelsDevCatalog(config.dataDir, { timeoutMs: config.requestTimeoutMs }),
  ])

  const pricingMap = new Map(overview.models.map((m) => [m.modelName, m]))
  let selectedInfos = []

  if (selectionMode === 'explicit') {
    const wanted = Array.isArray(options.models) ? options.models.map((s) => String(s || '').trim()).filter(Boolean) : []
    if (wanted.length === 0) throw new Error('selectionMode=explicit 时必须传入至少一个模型名')
    selectedInfos = wanted.map((id) => pricingMap.get(id) || { modelName: id, tags: [], supportedEndpoints: [] })
  } else if (selectionMode === 'recommended') {
    const rec = await recommendDriverModels(target, config, {
      difficulty: options.difficulty || 'medium',
      onlyAllowed: options.onlyAllowed !== false,
      minSuccessRate: options.minSuccessRate ?? 80,
      maxInputUsd: options.maxInputUsd ?? null,
      limit,
    })
    selectedInfos = rec.recommendations.map((r) => pricingMap.get(r.modelName) || { modelName: r.modelName, tags: [], supportedEndpoints: [] })
  } else {
    let list = overview.models.filter(isChatCapableModel)
    if (options.onlyAllowed !== false && overview.keyModelsLoaded) {
      list = list.filter((m) => m.keyAllowed === true)
    }
    if (options.group) {
      list = list.filter((m) => m.enableGroups.includes(options.group))
    }
    if (options.search) {
      const kw = String(options.search).trim().toLowerCase()
      list = list.filter((m) => m.modelName.toLowerCase().includes(kw) || (m.vendorName || '').toLowerCase().includes(kw))
    }
    if (options.minSuccessRate != null && options.minSuccessRate !== '') {
      const minSr = Number(options.minSuccessRate)
      list = list.filter((m) => (m.perf?.successRate ?? 100) >= minSr)
    }
    selectedInfos = list.slice(0, limit)
  }

  const existingModels = Array.isArray(existingProvider?.models) ? existingProvider.models : []
  const existingMap = new Map(existingModels.map((m) => [m.id, m]))
  const selectedIds = new Set(selectedInfos.map((m) => m.modelName))

  const addedModels = []
  const updatedModels = []
  const keptModels = []
  const removedModels = []
  const nextModels = []

  if (mode === 'merge') {
    for (const oldM of existingModels) {
      if (selectedIds.has(oldM.id)) {
        const info = selectedInfos.find((x) => x.modelName === oldM.id)
        const { profile: built, metaSource } = buildPiAiModelProfile(info, benchmarks, modelsDev, oldM, overwriteExisting)
        const changed = JSON.stringify(built) !== JSON.stringify(oldM)
        if (changed) updatedModels.push({ id: built.id, metaSource, before: oldM, after: built })
        else keptModels.push({ id: oldM.id })
        nextModels.push(built)
      } else {
        keptModels.push({ id: oldM.id })
        nextModels.push(oldM)
      }
    }
    for (const info of selectedInfos) {
      if (existingMap.has(info.modelName)) continue
      const { profile: built, metaSource } = buildPiAiModelProfile(info, benchmarks, modelsDev, null, true)
      addedModels.push({ id: built.id, metaSource, after: built })
      nextModels.push(built)
    }
  } else {
    for (const info of selectedInfos) {
      const oldM = existingMap.get(info.modelName) || null
      const { profile: built, metaSource } = buildPiAiModelProfile(info, benchmarks, modelsDev, oldM, overwriteExisting)
      if (!oldM) addedModels.push({ id: built.id, metaSource, after: built })
      else if (JSON.stringify(built) !== JSON.stringify(oldM)) updatedModels.push({ id: built.id, metaSource, before: oldM, after: built })
      else keptModels.push({ id: built.id })
      nextModels.push(built)
    }
    for (const oldM of existingModels) {
      if (!selectedIds.has(oldM.id)) removedModels.push({ id: oldM.id })
    }
  }

  if (nextModels.length === 0) {
    throw new Error('同步后模型列表为空（请放宽筛选条件或指定至少一个模型）')
  }

  let compat = existingProvider?.compat
  if (!compat && api === 'openai-completions') {
    compat = { supportsDeveloperRole: false, supportsStore: false }
  }

  const nextProviderProfile = {
    ...(existingProvider || {}),
    apiKeyEnv,
    api,
    baseURL,
    models: nextModels,
    ...(compat ? { compat } : {}),
  }
  if (api !== 'openai-completions' && nextProviderProfile.compat) {
    delete nextProviderProfile.compat
  }

  let credentialAction = 'keep'
  if (options.apiKey || target.apiKey) {
    if (!credDesc?.configured) credentialAction = 'create'
    else if (options.overwriteCredential) credentialAction = 'update'
  } else if (!credDesc?.configured) {
    credentialAction = 'missing'
  }

  return {
    providerId,
    isNewProvider: !existingProvider,
    mode,
    selectionMode,
    api,
    baseURL,
    apiKeyEnv,
    credentialAction,
    credentialConfigured: Boolean(credDesc?.configured),
    modelsDevCount: modelsDev.count,
    addedModels,
    updatedModels,
    keptModels,
    removedModels,
    totalResultModels: nextModels.length,
    nextProviderProfile,
  }
}

export async function applyDshSync(ctx, config, target, options = {}) {
  const preview = await previewDshSync(ctx, config, target, options)
  const { editor, credentials } = getRequiredServices(ctx)
  const piEntry = findEntryByIdOrName(editor, 'llm-pi-ai', '@deepseek-ai/dsh-llm-pi-ai')
  if (!piEntry) throw new Error('未找到 @deepseek-ai/dsh-llm-pi-ai 配置项')

  const keyToWrite = String(options.apiKey || target.apiKey || '').trim()
  let credentialWritten = false
  if (options.writeCredential !== false && keyToWrite) {
    if (!preview.credentialConfigured || options.overwriteCredential) {
      if (!credentials) throw new Error('credentials 服务不可用，无法写入 .credentials.yaml')
      await credentials.set(preview.apiKeyEnv, keyToWrite)
      credentialWritten = true
    }
  } else if (!preview.credentialConfigured && options.writeCredential !== false) {
    throw new Error('环境变量凭证 ' + preview.apiKeyEnv + ' 尚未配置且当前没有可用的 API Key，请先填写或登录站点')
  }

  await editor.edit(piEntry, (current) => {
    const prevProviders = current?.providers && typeof current.providers === 'object' ? current.providers : {}
    return {
      ...current,
      providers: {
        ...prevProviders,
        [preview.providerId]: preview.nextProviderProfile,
      },
    }
  })

  let defaultModelUpdated = null
  if (options.setDefaultModel) {
    const modelId = typeof options.setDefaultModel === 'string'
      ? options.setDefaultModel
      : preview.nextProviderProfile.models[0]?.id
    if (modelId) {
      defaultModelUpdated = await setDshDefaultModel(ctx, config, target, {
        providerId: preview.providerId,
        model: modelId,
        reasoningEffort: options.reasoningEffort,
        autoSyncIfMissing: false,
      })
    }
  }

  return {
    ok: true,
    providerId: preview.providerId,
    isNewProvider: preview.isNewProvider,
    apiKeyEnv: preview.apiKeyEnv,
    credentialWritten,
    addedCount: preview.addedModels.length,
    updatedCount: preview.updatedModels.length,
    keptCount: preview.keptModels.length,
    removedCount: preview.removedModels.length,
    totalResultModels: preview.totalResultModels,
    defaultModelUpdated,
  }
}

export async function setDshDefaultModel(ctx, config, target, options = {}) {
  const { editor, agentDefaultModel } = getRequiredServices(ctx)
  if (!editor) throw new Error('configEditor 服务不可用')

  const model = String(options.model || '').trim()
  if (!model) throw new Error('必须指定 model')

  let hostSlug = 'newapi'
  try {
    hostSlug = new URL(target.siteUrl).hostname.replace(/\./g, '-')
  } catch {}
  const providerId = sanitizeProviderId(
    options.providerId && options.providerId !== 'auto'
      ? options.providerId
      : (target.matchedProvider?.id || hostSlug),
  )

  const piEntry = findEntryByIdOrName(editor, 'llm-pi-ai', '@deepseek-ai/dsh-llm-pi-ai')
  const existingProvider = piEntry?.options?.config?.providers?.[providerId]
  const hasModel = Boolean(existingProvider?.models?.some((m) => m.id === model))

  let syncedProvider = null
  if (!hasModel && options.autoSyncIfMissing !== false) {
    syncedProvider = await applyDshSync(ctx, config, target, {
      providerId,
      selectionMode: 'explicit',
      mode: 'merge',
      models: [model],
      writeCredential: options.writeCredential !== false,
      apiKey: options.apiKey,
      apiKeyEnv: options.apiKeyEnv,
    })
  } else if (!existingProvider) {
    throw new Error('DSH 中尚未配置 Provider "' + providerId + '"，请开启 autoSyncIfMissing 或先同步该 Provider')
  }

  const updatedPiEntry = findEntryByIdOrName(editor, 'llm-pi-ai', '@deepseek-ai/dsh-llm-pi-ai')
  const modelEntry = updatedPiEntry?.options?.config?.providers?.[providerId]?.models?.find((m) => m.id === model)
  let reasoningEffort = options.reasoningEffort ? String(options.reasoningEffort).trim() : undefined
  if (!reasoningEffort && modelEntry?.reasoningEfforts && typeof modelEntry.reasoningEfforts === 'object') {
    if (modelEntry.reasoningEfforts.high) reasoningEffort = 'high'
    else if (modelEntry.reasoningEfforts.medium) reasoningEffort = 'medium'
    else {
      const firstNonOff = Object.keys(modelEntry.reasoningEfforts).find((k) => k !== 'off')
      if (firstNonOff) reasoningEffort = firstNonOff
    }
  }

  const nextSel = {
    provider: providerId,
    model,
    ...(reasoningEffort ? { reasoningEffort } : {}),
  }

  if (agentDefaultModel && typeof agentDefaultModel.saveSelection === 'function') {
    await agentDefaultModel.saveSelection(nextSel)
  } else {
    const defEntry = findEntryByIdOrName(editor, 'agent-default-model', '@deepseek-ai/dsh-agent-default-model')
    if (!defEntry) throw new Error('未找到 @deepseek-ai/dsh-agent-default-model 服务或配置项')
    await editor.edit(defEntry, () => nextSel)
  }

  const auxiliaryUpdated = []
  if (options.setTitleModel) {
    const titleEntry = findEntryByIdOrName(editor, 'optional-session-title-all-prompts', '@deepseek-ai/dsh-session-title-all-prompts-llm')
    if (titleEntry) {
      await editor.edit(titleEntry, (cur) => ({ ...cur, provider: providerId, model }))
      auxiliaryUpdated.push('session-title')
    }
  }
  if (options.setCommitModel) {
    const sidebarEntry = findEntryByIdOrName(editor, 'better-sidebar', 'dsh-better-sidebar')
    if (sidebarEntry) {
      await editor.edit(sidebarEntry, (cur) => ({
        ...cur,
        pluginSettings: {
          ...(cur?.pluginSettings || {}),
          git: {
            ...(cur?.pluginSettings?.git || {}),
            commitModel: providerId + '/' + model,
          },
        },
      }))
      auxiliaryUpdated.push('better-sidebar-git-commit')
    }
  }

  return {
    ok: true,
    defaultModel: nextSel,
    syncedProvider,
    auxiliaryUpdated,
  }
}

export async function provisionGroupRoute(ctx, config, target, options = {}) {
  const group = String(options.group || '').trim()
  if (!group) throw new Error('必须指定目标分组 group')

  let hostSlug = 'newapi'
  try {
    hostSlug = new URL(target.siteUrl).hostname.replace(/\./g, '-')
  } catch {}
  const groupSlug = group.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'group'
  const providerId = sanitizeProviderId(options.providerId || (hostSlug + '-' + groupSlug))
  const apiKeyEnv = String(options.apiKeyEnv || deriveApiKeyEnv(providerId)).trim()
  if (!CRED_REF_RE.test(apiKeyEnv)) {
    throw new Error('凭证变量名 "' + apiKeyEnv + '" 不合法')
  }

  let apiKey = String(options.apiKey || '').trim()
  let createdTokenId = null
  const tokenName = String(options.tokenName || ('dsh-' + groupSlug + '-' + Date.now().toString(36))).slice(0, 48)

  if (!apiKey) {
    if (!target.accessToken && !target.cookie) {
      throw new Error('一键为分组创建专属令牌需要站点账号登录态（Access Token / 账密登录），或直接传入 apiKey')
    }
    await mutateUserToken(target, 'create', {
      name: tokenName,
      group,
      unlimited_quota: true,
      remain_quota: 500000,
      expired_time: -1,
      model_limits_enabled: false,
      model_limits: '',
    }, config.requestTimeoutMs)

    const listRes = await fetchUserTokens(target, { keyword: tokenName, page: 0, size: 10 }, config.requestTimeoutMs)
    const found = (listRes.page?.items || []).find((t) => t.name === tokenName)
    if (!found?.id) {
      throw new Error('已在站点创建令牌 "' + tokenName + '"，但未能在列表中找到它')
    }
    createdTokenId = found.id
    apiKey = await revealUserTokenKey(target, found.id, config.requestTimeoutMs)
  }

  const syncRes = await applyDshSync(ctx, config, { ...target, apiKey }, {
    providerId,
    apiKey,
    apiKeyEnv,
    overwriteCredential: true,
    writeCredential: true,
    selectionMode: Array.isArray(options.models) && options.models.length > 0 ? 'explicit' : 'allowed',
    models: options.models,
    group,
    onlyAllowed: false,
    limit: Number(options.limit) || 25,
    setDefaultModel: options.setDefaultModel,
    reasoningEffort: options.reasoningEffort,
  })

  return {
    ok: true,
    group,
    tokenName: createdTokenId ? tokenName : null,
    createdTokenId,
    ...syncRes,
  }
}
