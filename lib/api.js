import { URL } from 'node:url'
import {
  loadSecrets,
  normalizeSiteUrl,
  resolveEffectiveTarget,
  saveSecrets,
  saveSettings,
  sitesMatch,
} from './config.js'
import {
  doUserCheckin,
  fetchAggregatedPricing,
  fetchBalance,
  fetchBillingAndSubscriptions,
  fetchSitePublicInfo,
  fetchTokenLogs,
  fetchUserDashboardLogs,
  fetchUserProfile,
  fetchUserTokens,
  loginWithPassword,
  logoutStation,
  mutateUserToken,
  probeModel,
  redeemCode,
  revealUserTokenKey,
  transferAffQuota,
  updateSubscriptionAction,
  verify2FALogin,
} from './newapi.js'
import {
  applyDshSync,
  getDshSyncState,
  previewDshSync,
  provisionGroupRoute,
  setDshDefaultModel,
} from './dsh_sync.js'
import { recommendDriverModels } from './recommender.js'
import { verifyModelIdentity } from './verify.js'

const PREFIX = '/dsh-newapi-pricing/api'
const MAX_BODY_BYTES = 64 * 1024

function isLoopback(address) {
  return address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1'
}

function originTrusted(origin, host) {
  try {
    const url = new URL(origin)
    if (url.host === host) return true
    return url.protocol === 'dsh-app:'
  } catch {
    return false
  }
}

function isSameOrigin(request) {
  if (!isLoopback(request.socket?.remoteAddress)) return false
  const origin = request.headers?.origin
  if (typeof origin !== 'string' || origin === '') return true
  return originTrusted(origin, request.headers?.host)
}

function applyCors(request, response) {
  if (!isLoopback(request.socket?.remoteAddress)) return
  const origin = request.headers?.origin
  if (typeof origin !== 'string' || origin === '') return
  if (!originTrusted(origin, request.headers?.host)) return
  response.setHeader('access-control-allow-origin', origin)
  response.setHeader('vary', 'origin')
  response.setHeader('access-control-allow-methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS')
  response.setHeader('access-control-allow-headers', 'content-type')
  response.setHeader('access-control-max-age', '600')
}

function sendJson(response, status, payload) {
  response.writeHead(status, {
    'cache-control': 'no-store',
    'content-type': 'application/json; charset=utf-8',
  })
  response.end(JSON.stringify(payload))
}

async function readJson(request) {
  const type = String(request.headers?.['content-type'] ?? '')
  if (!type.includes('application/json')) throw new Error('Content-Type 必须是 application/json')
  const chunks = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) throw new Error('请求体过大')
    chunks.push(chunk)
  }
  if (size === 0) return {}
  const text = Buffer.concat(chunks).toString('utf8')
  const parsed = JSON.parse(text)
  return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
}

function parseQuery(request) {
  try {
    const u = new URL(request.url || '/', 'http://127.0.0.1')
    return u.searchParams
  } catch {
    return new URLSearchParams()
  }
}

function saveSiteAuth(config, siteUrl, { accessToken, userId, username, cookies, authMode }) {
  const secrets = loadSecrets(config.dataDir)
  const existing = secrets[siteUrl] || {}
  const next = { ...existing }
  if (accessToken) next.accessToken = accessToken
  if (userId) next.userId = String(userId)
  if (username) next.username = String(username)
  if (Array.isArray(cookies) && cookies.length > 0) {
    next.cookie = cookies.map((c) => String(c).split(';')[0]).join('; ')
  }
  if (authMode) next.authMode = authMode
  secrets[siteUrl] = next
  saveSecrets(config.dataDir, secrets)
}

export function installApi(ctx, config, logger = console) {
  if (typeof ctx?.inject !== 'function') return
  ctx.inject(['webServer'], (webCtx) => {
    const server = webCtx.webServer ?? (typeof webCtx.get === 'function' ? webCtx.get('webServer') : undefined)
    if (!server || typeof server.register !== 'function') return undefined

    const register = (kind, path, handler) => webCtx.effect(
      () => server.register({
        kind,
        path,
        handler: async (request, response) => {
          applyCors(request, response)
          if (request.method === 'OPTIONS') {
            response.writeHead(204)
            response.end()
            return
          }
          await handler(request, response)
        },
      }),
      `dsh-newapi-pricing: route ${path}`,
    )

    register('exact', `${PREFIX}/state`, async (request, response) => {
      if (request.method !== 'GET') {
        response.writeHead(405, { allow: 'GET' })
        response.end()
        return
      }
      const q = parseQuery(request)
      const target = await resolveEffectiveTarget(ctx, config, {
        siteUrl: q.get('siteUrl') || undefined,
        providerId: q.get('providerId') || undefined,
      })
      const secrets = loadSecrets(config.dataDir)
      const siteSecret = secrets[target.siteUrl] || Object.entries(secrets).find(([k]) => sitesMatch(k, target.siteUrl))?.[1] || {}
      sendJson(response, 200, {
        ok: true,
        config: {
          defaultSiteUrl: config.defaultSiteUrl,
          activeSiteUrl: config.activeSiteUrl,
          activeProviderId: config.activeProviderId,
          preferDshKey: config.preferDshKey,
          savedSites: config.savedSites,
          requestTimeoutMs: config.requestTimeoutMs,
        },
        target: {
          siteUrl: target.siteUrl,
          webSiteUrl: target.webSiteUrl,
          keySource: target.keySource,
          keyPreview: target.keyPreview,
          hasApiKey: Boolean(target.apiKey),
          hasSavedApiKey: Boolean(siteSecret.apiKey),
          hasAccessToken: Boolean(target.accessToken || target.cookie),
          authMode: target.authMode,
          username: target.username,
          userId: target.userId,
          matchedProvider: target.matchedProvider,
        },
        providers: target.providers,
      })
    })

    register('exact', `${PREFIX}/config`, async (request, response) => {
      if (request.method !== 'POST') {
        response.writeHead(405, { allow: 'POST' })
        response.end()
        return
      }
      if (!isSameOrigin(request)) {
        sendJson(response, 403, { ok: false, error: '请求来源不受信任' })
        return
      }
      try {
        const body = await readJson(request)
        if (typeof body.activeSiteUrl === 'string') {
          const norm = normalizeSiteUrl(body.activeSiteUrl)
          if (!norm) {
            sendJson(response, 400, { ok: false, error: '站点 URL 不合法' })
            return
          }
          config.activeSiteUrl = norm
          if (!config.savedSites.some((s) => sitesMatch(s.siteUrl, norm))) {
            let label = norm
            try { label = new URL(norm).host } catch {}
            config.savedSites.push({ id: `site-${Date.now()}`, label, siteUrl: norm })
          }
        }
        if (typeof body.activeProviderId === 'string') {
          config.activeProviderId = body.activeProviderId.trim() || 'auto'
        }
        if (typeof body.preferDshKey === 'boolean') {
          config.preferDshKey = body.preferDshKey
        }
        if (Array.isArray(body.savedSites)) {
          config.savedSites = body.savedSites
            .filter((s) => s && normalizeSiteUrl(s.siteUrl))
            .map((s) => ({
              id: String(s.id || `site-${Date.now()}`),
              label: String(s.label || s.siteUrl),
              siteUrl: normalizeSiteUrl(s.siteUrl),
            }))
        }
        saveSettings(config.dataDir, {
          activeSiteUrl: config.activeSiteUrl,
          activeProviderId: config.activeProviderId,
          preferDshKey: config.preferDshKey,
          savedSites: config.savedSites,
        })
        const target = await resolveEffectiveTarget(ctx, config)
        sendJson(response, 200, {
          ok: true,
          config: {
            activeSiteUrl: config.activeSiteUrl,
            activeProviderId: config.activeProviderId,
            preferDshKey: config.preferDshKey,
            savedSites: config.savedSites,
          },
          target: {
            siteUrl: target.siteUrl,
            keySource: target.keySource,
            keyPreview: target.keyPreview,
            hasApiKey: Boolean(target.apiKey),
            hasAccessToken: Boolean(target.accessToken || target.cookie),
            matchedProvider: target.matchedProvider,
          },
        })
      } catch (err) {
        sendJson(response, 400, { ok: false, error: String(err?.message ?? err) })
      }
    })

    register('exact', `${PREFIX}/secret`, async (request, response) => {
      if (request.method !== 'POST' && request.method !== 'DELETE') {
        response.writeHead(405, { allow: 'POST, DELETE' })
        response.end()
        return
      }
      if (!isSameOrigin(request)) {
        sendJson(response, 403, { ok: false, error: '请求来源不受信任' })
        return
      }
      try {
        const q = parseQuery(request)
        if (request.method === 'DELETE') {
          const siteUrl = normalizeSiteUrl(q.get('siteUrl') || config.activeSiteUrl)
          const secrets = loadSecrets(config.dataDir)
          for (const key of Object.keys(secrets)) {
            if (sitesMatch(key, siteUrl)) delete secrets[key]
          }
          saveSecrets(config.dataDir, secrets)
          sendJson(response, 200, { ok: true })
          return
        }
        const body = await readJson(request)
        const siteUrl = normalizeSiteUrl(body.siteUrl || config.activeSiteUrl)
        if (!siteUrl) {
          sendJson(response, 400, { ok: false, error: '站点 URL 不合法' })
          return
        }
        const secrets = loadSecrets(config.dataDir)
        const existing = secrets[siteUrl] || {}
        const next = { ...existing }
        if (typeof body.apiKey === 'string') {
          const trimmed = body.apiKey.trim()
          if (trimmed) next.apiKey = trimmed
          else delete next.apiKey
        }
        if (typeof body.accessToken === 'string') {
          const trimmed = body.accessToken.trim()
          if (trimmed) {
            next.accessToken = trimmed
            next.authMode = 'pat'
          } else {
            delete next.accessToken
          }
        }
        if (typeof body.userId === 'string') {
          const trimmed = body.userId.trim()
          if (trimmed) next.userId = trimmed
          else delete next.userId
        }
        secrets[siteUrl] = next
        saveSecrets(config.dataDir, secrets)
        const target = await resolveEffectiveTarget(ctx, config, { siteUrl })
        sendJson(response, 200, {
          ok: true,
          keySource: target.keySource,
          keyPreview: target.keyPreview,
          hasApiKey: Boolean(target.apiKey),
          hasAccessToken: Boolean(target.accessToken || target.cookie),
        })
      } catch (err) {
        sendJson(response, 400, { ok: false, error: String(err?.message ?? err) })
      }
    })

    register('exact', `${PREFIX}/public-info`, async (request, response) => {
      if (request.method !== 'GET') {
        response.writeHead(405, { allow: 'GET' })
        response.end()
        return
      }
      try {
        const q = parseQuery(request)
        const target = await resolveEffectiveTarget(ctx, config, {
          siteUrl: q.get('siteUrl') || undefined,
          providerId: q.get('providerId') || undefined,
        })
        const info = await fetchSitePublicInfo(target, config.requestTimeoutMs)
        sendJson(response, 200, { ok: true, info })
      } catch (err) {
        sendJson(response, 502, { ok: false, error: String(err?.message ?? err) })
      }
    })

    register('exact', `${PREFIX}/auth/login`, async (request, response) => {
      if (request.method !== 'POST') {
        response.writeHead(405, { allow: 'POST' })
        response.end()
        return
      }
      if (!isSameOrigin(request)) {
        sendJson(response, 403, { ok: false, error: '请求来源不受信任' })
        return
      }
      try {
        const body = await readJson(request)
        const target = await resolveEffectiveTarget(ctx, config, {
          siteUrl: body.siteUrl || undefined,
        })
        const res = await loginWithPassword(target, {
          username: String(body.username || '').trim(),
          password: String(body.password || ''),
          turnstileToken: String(body.turnstileToken || '').trim(),
        }, config.requestTimeoutMs)
        if (!res.requiresVerification && (res.accessToken || res.cookies?.length)) {
          saveSiteAuth(config, target.siteUrl, {
            accessToken: res.accessToken,
            userId: res.user?.id,
            username: res.user?.username || body.username,
            cookies: res.cookies,
            authMode: 'session',
          })
        }
        sendJson(response, 200, {
          ok: true,
          requiresVerification: Boolean(res.requiresVerification),
          challenge: res.challenge || null,
          user: res.user || null,
        })
      } catch (err) {
        sendJson(response, 400, { ok: false, error: String(err?.message ?? err) })
      }
    })

    register('exact', `${PREFIX}/auth/2fa`, async (request, response) => {
      if (request.method !== 'POST') {
        response.writeHead(405, { allow: 'POST' })
        response.end()
        return
      }
      if (!isSameOrigin(request)) {
        sendJson(response, 403, { ok: false, error: '请求来源不受信任' })
        return
      }
      try {
        const body = await readJson(request)
        const target = await resolveEffectiveTarget(ctx, config, { siteUrl: body.siteUrl || undefined })
        const res = await verify2FALogin(target, body, config.requestTimeoutMs)
        saveSiteAuth(config, target.siteUrl, {
          accessToken: res.accessToken,
          userId: res.user?.id,
          username: res.user?.username,
          cookies: res.cookies,
          authMode: 'session',
        })
        sendJson(response, 200, { ok: true, user: res.user || null })
      } catch (err) {
        sendJson(response, 400, { ok: false, error: String(err?.message ?? err) })
      }
    })

    register('exact', `${PREFIX}/auth/logout`, async (request, response) => {
      if (request.method !== 'POST') {
        response.writeHead(405, { allow: 'POST' })
        response.end()
        return
      }
      if (!isSameOrigin(request)) {
        sendJson(response, 403, { ok: false, error: '请求来源不受信任' })
        return
      }
      try {
        const body = await readJson(request)
        const target = await resolveEffectiveTarget(ctx, config, { siteUrl: body.siteUrl || undefined })
        await logoutStation(target, config.requestTimeoutMs)
        const secrets = loadSecrets(config.dataDir)
        for (const k of Object.keys(secrets)) {
          if (sitesMatch(k, target.siteUrl)) {
            delete secrets[k].accessToken
            delete secrets[k].cookie
            delete secrets[k].authMode
            delete secrets[k].username
          }
        }
        saveSecrets(config.dataDir, secrets)
        sendJson(response, 200, { ok: true })
      } catch (err) {
        sendJson(response, 400, { ok: false, error: String(err?.message ?? err) })
      }
    })

    register('exact', `${PREFIX}/account/profile`, async (request, response) => {
      if (request.method !== 'GET') {
        response.writeHead(405, { allow: 'GET' })
        response.end()
        return
      }
      try {
        const q = parseQuery(request)
        const target = await resolveEffectiveTarget(ctx, config, { siteUrl: q.get('siteUrl') || undefined })
        const profile = await fetchUserProfile(target, config.requestTimeoutMs)
        sendJson(response, 200, { ok: true, profile })
      } catch (err) {
        sendJson(response, 401, { ok: false, error: String(err?.message ?? err) })
      }
    })

    register('exact', `${PREFIX}/account/checkin`, async (request, response) => {
      if (request.method !== 'POST') {
        response.writeHead(405, { allow: 'POST' })
        response.end()
        return
      }
      if (!isSameOrigin(request)) {
        sendJson(response, 403, { ok: false, error: '请求来源不受信任' })
        return
      }
      try {
        const body = await readJson(request)
        const target = await resolveEffectiveTarget(ctx, config, { siteUrl: body.siteUrl || undefined })
        const result = await doUserCheckin(target, String(body.turnstileToken || ''), config.requestTimeoutMs)
        sendJson(response, 200, { ok: true, result })
      } catch (err) {
        sendJson(response, 400, { ok: false, error: String(err?.message ?? err) })
      }
    })

    register('exact', `${PREFIX}/tokens`, async (request, response) => {
      try {
        const q = parseQuery(request)
        if (request.method === 'GET') {
          const target = await resolveEffectiveTarget(ctx, config, { siteUrl: q.get('siteUrl') || undefined })
          const data = await fetchUserTokens(target, {
            page: Number(q.get('p')) || 0,
            size: Number(q.get('size')) || 50,
            keyword: q.get('keyword') || '',
          }, config.requestTimeoutMs)
          sendJson(response, 200, { ok: true, ...data })
          return
        }
        if (!isSameOrigin(request)) {
          sendJson(response, 403, { ok: false, error: '请求来源不受信任' })
          return
        }
        const body = await readJson(request)
        const target = await resolveEffectiveTarget(ctx, config, { siteUrl: body.siteUrl || undefined })
        if (body.action === 'reveal') {
          const key = await revealUserTokenKey(target, body.id, config.requestTimeoutMs)
          sendJson(response, 200, { ok: true, key })
          return
        }
        if (body.action === 'use_in_plugin') {
          const key = await revealUserTokenKey(target, body.id, config.requestTimeoutMs)
          const secrets = loadSecrets(config.dataDir)
          secrets[target.siteUrl] = { ...(secrets[target.siteUrl] || {}), apiKey: key }
          saveSecrets(config.dataDir, secrets)
          sendJson(response, 200, { ok: true, saved: true })
          return
        }
        const res = await mutateUserToken(target, body.action, body.token || body, config.requestTimeoutMs)
        sendJson(response, 200, { ok: true, result: res })
      } catch (err) {
        sendJson(response, 400, { ok: false, error: String(err?.message ?? err) })
      }
    })

    register('exact', `${PREFIX}/logs/self`, async (request, response) => {
      if (request.method !== 'GET') {
        response.writeHead(405, { allow: 'GET' })
        response.end()
        return
      }
      try {
        const q = parseQuery(request)
        const target = await resolveEffectiveTarget(ctx, config, { siteUrl: q.get('siteUrl') || undefined })
        const data = await fetchUserDashboardLogs(target, {
          page: Number(q.get('p')) || 0,
          size: Number(q.get('size')) || 30,
          modelName: q.get('model_name') || '',
          tokenName: q.get('token_name') || '',
          group: q.get('group') || '',
          type: Number(q.get('type')) || 0,
        }, config.requestTimeoutMs)
        sendJson(response, 200, { ok: true, ...data })
      } catch (err) {
        sendJson(response, 400, { ok: false, error: String(err?.message ?? err) })
      }
    })

    register('exact', `${PREFIX}/billing`, async (request, response) => {
      try {
        const q = parseQuery(request)
        if (request.method === 'GET') {
          const target = await resolveEffectiveTarget(ctx, config, { siteUrl: q.get('siteUrl') || undefined })
          const data = await fetchBillingAndSubscriptions(target, config.requestTimeoutMs)
          sendJson(response, 200, { ok: true, ...data })
          return
        }
        if (!isSameOrigin(request)) {
          sendJson(response, 403, { ok: false, error: '请求来源不受信任' })
          return
        }
        const body = await readJson(request)
        const target = await resolveEffectiveTarget(ctx, config, { siteUrl: body.siteUrl || undefined })
        if (body.action === 'redeem') {
          const res = await redeemCode(target, String(body.key || '').trim(), String(body.turnstileToken || ''), config.requestTimeoutMs)
          sendJson(response, 200, { ok: true, result: res })
          return
        }
        if (body.action === 'aff_transfer') {
          const res = await transferAffQuota(target, Number(body.quota || 0), config.requestTimeoutMs)
          sendJson(response, 200, { ok: true, result: res })
          return
        }
        if (body.action === 'sub_preference' || body.action === 'sub_renewal') {
          const res = await updateSubscriptionAction(target, body.action === 'sub_preference' ? 'preference' : 'renewal', body, config.requestTimeoutMs)
          sendJson(response, 200, { ok: true, result: res })
          return
        }
        sendJson(response, 400, { ok: false, error: '未知账单操作' })
      } catch (err) {
        sendJson(response, 400, { ok: false, error: String(err?.message ?? err) })
      }
    })

    register('exact', `${PREFIX}/balance`, async (request, response) => {
      if (request.method !== 'GET') {
        response.writeHead(405, { allow: 'GET' })
        response.end()
        return
      }
      try {
        const q = parseQuery(request)
        const target = await resolveEffectiveTarget(ctx, config, {
          siteUrl: q.get('siteUrl') || undefined,
          providerId: q.get('providerId') || undefined,
        })
        const balance = await fetchBalance(target, config.requestTimeoutMs)
        sendJson(response, 200, { ok: true, balance })
      } catch (err) {
        sendJson(response, 502, { ok: false, error: String(err?.message ?? err) })
      }
    })

    register('exact', `${PREFIX}/overview`, async (request, response) => {
      if (request.method !== 'GET') {
        response.writeHead(405, { allow: 'GET' })
        response.end()
        return
      }
      try {
        const q = parseQuery(request)
        const target = await resolveEffectiveTarget(ctx, config, {
          siteUrl: q.get('siteUrl') || undefined,
          providerId: q.get('providerId') || undefined,
        })
        const overview = await fetchAggregatedPricing(target, {
          group: q.get('group') || '',
          hours: Number(q.get('hours')) || 24,
        }, config.requestTimeoutMs)
        sendJson(response, 200, { ok: true, overview })
      } catch (err) {
        logger?.warn?.(`[dsh-newapi-pricing] overview failed: ${err?.message ?? err}`)
        sendJson(response, 502, { ok: false, error: String(err?.message ?? err) })
      }
    })

    register('exact', `${PREFIX}/logs`, async (request, response) => {
      if (request.method !== 'GET') {
        response.writeHead(405, { allow: 'GET' })
        response.end()
        return
      }
      try {
        const q = parseQuery(request)
        const target = await resolveEffectiveTarget(ctx, config, {
          siteUrl: q.get('siteUrl') || undefined,
          providerId: q.get('providerId') || undefined,
        })
        const logs = await fetchTokenLogs(target, config.requestTimeoutMs)
        sendJson(response, 200, { ok: true, logs })
      } catch (err) {
        sendJson(response, 502, { ok: false, error: String(err?.message ?? err) })
      }
    })

    register('exact', `${PREFIX}/recommend`, async (request, response) => {
      if (request.method !== 'GET') {
        response.writeHead(405, { allow: 'GET' })
        response.end()
        return
      }
      try {
        const q = parseQuery(request)
        const target = await resolveEffectiveTarget(ctx, config, {
          siteUrl: q.get('siteUrl') || undefined,
          providerId: q.get('providerId') || undefined,
        })
        const data = await recommendDriverModels(target, config, {
          difficulty: q.get('difficulty') || 'medium',
          onlyAllowed: q.get('onlyAllowed') !== 'false',
          minSuccessRate: q.get('minSuccessRate') ? Number(q.get('minSuccessRate')) : 80,
          maxInputUsd: q.get('maxInputUsd') || null,
          refreshBenchmarks: q.get('refresh') === '1',
          limit: Number(q.get('limit')) || 20,
        })
        sendJson(response, 200, { ok: true, ...data })
      } catch (err) {
        sendJson(response, 502, { ok: false, error: String(err?.message ?? err) })
      }
    })

    register('exact', `${PREFIX}/verify-model`, async (request, response) => {
      if (request.method !== 'POST') {
        response.writeHead(405, { allow: 'POST' })
        response.end()
        return
      }
      if (!isSameOrigin(request)) {
        sendJson(response, 403, { ok: false, error: '请求来源不受信任' })
        return
      }
      try {
        const body = await readJson(request)
        const target = await resolveEffectiveTarget(ctx, config, {
          siteUrl: body.siteUrl || undefined,
          providerId: body.providerId || undefined,
        })
        const result = await verifyModelIdentity(target, String(body.model || '').trim(), {
          rounds: Number(body.rounds) || 2,
          timeoutMs: config.requestTimeoutMs,
        })
        sendJson(response, 200, { ok: true, verification: result })
      } catch (err) {
        sendJson(response, 400, { ok: false, error: String(err?.message ?? err) })
      }
    })

    register('exact', `${PREFIX}/dsh-sync/state`, async (request, response) => {
      if (request.method !== 'GET') {
        response.writeHead(405, { allow: 'GET' })
        response.end()
        return
      }
      try {
        const syncState = await getDshSyncState(ctx)
        sendJson(response, 200, { ok: true, syncState })
      } catch (err) {
        sendJson(response, 500, { ok: false, error: String(err?.message ?? err) })
      }
    })

    register('exact', `${PREFIX}/dsh-sync/preview`, async (request, response) => {
      if (request.method !== 'POST') {
        response.writeHead(405, { allow: 'POST' })
        response.end()
        return
      }
      if (!isSameOrigin(request)) {
        sendJson(response, 403, { ok: false, error: '请求来源不受信任' })
        return
      }
      try {
        const body = await readJson(request)
        const target = await resolveEffectiveTarget(ctx, config, {
          siteUrl: body.siteUrl || undefined,
          providerId: body.targetProviderId || body.providerId || undefined,
          apiKey: body.apiKey || undefined,
        })
        const preview = await previewDshSync(ctx, config, target, body)
        sendJson(response, 200, { ok: true, preview })
      } catch (err) {
        sendJson(response, 400, { ok: false, error: String(err?.message ?? err) })
      }
    })

    register('exact', `${PREFIX}/dsh-sync/apply`, async (request, response) => {
      if (request.method !== 'POST') {
        response.writeHead(405, { allow: 'POST' })
        response.end()
        return
      }
      if (!isSameOrigin(request)) {
        sendJson(response, 403, { ok: false, error: '请求来源不受信任' })
        return
      }
      try {
        const body = await readJson(request)
        const target = await resolveEffectiveTarget(ctx, config, {
          siteUrl: body.siteUrl || undefined,
          providerId: body.targetProviderId || body.providerId || undefined,
          apiKey: body.apiKey || undefined,
        })
        const result = await applyDshSync(ctx, config, target, body)
        const syncState = await getDshSyncState(ctx)
        sendJson(response, 200, { ok: true, result, syncState })
      } catch (err) {
        sendJson(response, 400, { ok: false, error: String(err?.message ?? err) })
      }
    })

    register('exact', `${PREFIX}/dsh-sync/default-model`, async (request, response) => {
      if (request.method !== 'POST') {
        response.writeHead(405, { allow: 'POST' })
        response.end()
        return
      }
      if (!isSameOrigin(request)) {
        sendJson(response, 403, { ok: false, error: '请求来源不受信任' })
        return
      }
      try {
        const body = await readJson(request)
        const target = await resolveEffectiveTarget(ctx, config, {
          siteUrl: body.siteUrl || undefined,
          providerId: body.targetProviderId || body.providerId || undefined,
          apiKey: body.apiKey || undefined,
        })
        const result = await setDshDefaultModel(ctx, config, target, body)
        const syncState = await getDshSyncState(ctx)
        sendJson(response, 200, { ok: true, result, syncState })
      } catch (err) {
        sendJson(response, 400, { ok: false, error: String(err?.message ?? err) })
      }
    })

    register('exact', `${PREFIX}/dsh-sync/provision-group`, async (request, response) => {
      if (request.method !== 'POST') {
        response.writeHead(405, { allow: 'POST' })
        response.end()
        return
      }
      if (!isSameOrigin(request)) {
        sendJson(response, 403, { ok: false, error: '请求来源不受信任' })
        return
      }
      try {
        const body = await readJson(request)
        const target = await resolveEffectiveTarget(ctx, config, {
          siteUrl: body.siteUrl || undefined,
          providerId: body.targetProviderId || body.providerId || undefined,
          apiKey: body.apiKey || undefined,
        })
        const result = await provisionGroupRoute(ctx, config, target, body)
        const syncState = await getDshSyncState(ctx)
        sendJson(response, 200, { ok: true, result, syncState })
      } catch (err) {
        sendJson(response, 400, { ok: false, error: String(err?.message ?? err) })
      }
    })

    register('exact', `${PREFIX}/probe`, async (request, response) => {
      if (request.method !== 'POST') {
        response.writeHead(405, { allow: 'POST' })
        response.end()
        return
      }
      if (!isSameOrigin(request)) {
        sendJson(response, 403, { ok: false, error: '请求来源不受信任' })
        return
      }
      try {
        const body = await readJson(request)
        const target = await resolveEffectiveTarget(ctx, config, {
          siteUrl: body.siteUrl || undefined,
          providerId: body.providerId || undefined,
        })
        const result = await probeModel(target, String(body.model || '').trim(), config.requestTimeoutMs)
        sendJson(response, 200, { ok: true, result })
      } catch (err) {
        sendJson(response, 400, { ok: false, error: String(err?.message ?? err) })
      }
    })
  })
}
