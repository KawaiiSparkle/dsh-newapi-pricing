import { publicEncrypt, constants as cryptoConstants } from 'node:crypto'

async function fetchJson(url, options = {}, timeoutMs = 15000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        accept: 'application/json',
        ...(options.headers || {}),
      },
    })
    const text = await res.text()
    let data = null
    try {
      data = JSON.parse(text)
    } catch {
      data = null
    }
    const setCookie = typeof res.headers.getSetCookie === 'function'
      ? res.headers.getSetCookie()
      : (res.headers.get('set-cookie') ? [res.headers.get('set-cookie')] : [])
    return { ok: res.ok, status: res.status, data, rawText: text.slice(0, 400), url, setCookie }
  } catch (err) {
    return {
      ok: false,
      status: 0,
      data: null,
      error: err?.name === 'AbortError' ? `请求超时 (${timeoutMs}ms)` : String(err?.message ?? err),
      url,
      setCookie: [],
    }
  } finally {
    clearTimeout(timer)
  }
}

async function fetchWithFallback(urls, options, timeoutMs) {
  let last = null
  for (const url of urls) {
    if (!url) continue
    const res = await fetchJson(url, options, timeoutMs)
    if (res.ok && res.data) return res
    last = res
  }
  return last
}

function uniqueUrls(candidates) {
  return [...new Set(candidates.filter(Boolean))]
}

function userAuthHeaders(target, extra = {}) {
  const headers = { ...extra }
  if (target.accessToken) headers.authorization = `Bearer ${target.accessToken}`
  if (target.userId) headers['New-Api-User'] = String(target.userId)
  if (target.cookie) headers.cookie = target.cookie
  return headers
}

function assertUserAuth(target) {
  if (!target.accessToken && !target.cookie) {
    throw new Error('需要登录站点账号或配置 System Access Token (PAT) 才能使用此功能')
  }
}

function roundPrice(v) {
  if (!Number.isFinite(v)) return null
  return Number(v.toFixed(6))
}

function computeModelPrice(item, groupName, groupRatioMap) {
  const effectiveRatio = Number(
    item.group_model_ratio?.[groupName]
      ?? groupRatioMap?.[groupName]
      ?? 1,
  )
  if (item.quota_type === 1) {
    return {
      group: groupName,
      effectiveRatio,
      quotaType: 'per_call',
      perCallUsd: roundPrice(Number(item.model_price || 0) * effectiveRatio),
      inputPer1MUsd: null,
      outputPer1MUsd: null,
      cacheReadPer1MUsd: null,
    }
  }
  const inputPer1MUsd = 2 * Number(item.model_ratio || 0) * effectiveRatio
  const outputPer1MUsd = inputPer1MUsd * Number(item.completion_ratio || 1)
  const cacheReadPer1MUsd = item.cache_ratio != null ? inputPer1MUsd * Number(item.cache_ratio) : null
  return {
    group: groupName,
    effectiveRatio,
    quotaType: 'per_token',
    perCallUsd: null,
    inputPer1MUsd: roundPrice(inputPer1MUsd),
    outputPer1MUsd: roundPrice(outputPer1MUsd),
    cacheReadPer1MUsd: cacheReadPer1MUsd !== null ? roundPrice(cacheReadPer1MUsd) : null,
  }
}

export async function fetchSitePublicInfo(target, timeoutMs = 15000) {
  const baseCandidates = uniqueUrls([target.webSiteUrl, target.siteUrl])
  const [statusRes, noticeRes, uptimeRes, trafficRes, userRankRes] = await Promise.all([
    fetchWithFallback(baseCandidates.map((b) => `${b}/api/status`), {}, timeoutMs),
    fetchWithFallback(baseCandidates.map((b) => `${b}/api/notice`), {}, timeoutMs),
    fetchWithFallback(baseCandidates.map((b) => `${b}/api/uptime/status`), {}, timeoutMs),
    fetchWithFallback(baseCandidates.map((b) => `${b}/api/rankings/traffic`), {}, timeoutMs),
    fetchWithFallback(baseCandidates.map((b) => `${b}/api/rankings/users`), {}, timeoutMs),
  ])

  const statusData = statusRes?.ok && statusRes.data?.data ? statusRes.data.data : {}
  const noticeData = noticeRes?.ok ? noticeRes.data?.data : null

  return {
    siteUrl: target.siteUrl,
    webSiteUrl: target.webSiteUrl,
    systemName: statusData.system_name || 'new-api',
    version: statusData.version || '',
    quotaPerUnit: Number(statusData.quota_per_unit || 500000),
    passwordLoginEnabled: statusData.password_login_enabled !== false,
    passwordEncryptionEnabled: Boolean(statusData.password_login_encryption_enabled),
    turnstileCheck: Boolean(statusData.turnstile_check),
    turnstileSiteKey: statusData.turnstile_site_key || '',
    hcaptchaCheck: Boolean(statusData.hcaptcha_check),
    loginCaptchaType: statusData.login_captcha_type || '',
    redemptionCaptchaType: statusData.redemption_captcha_type || '',
    checkinEnabled: Boolean(statusData.checkin_enabled),
    uptimeEnabled: Boolean(statusData.uptime_kuma_enabled),
    announcements: Array.isArray(statusData.announcements) ? statusData.announcements : [],
    notice: typeof noticeData === 'string' ? noticeData : '',
    uptime: uptimeRes?.ok && Array.isArray(uptimeRes.data?.data) ? uptimeRes.data.data : [],
    traffic: trafficRes?.ok && trafficRes.data?.data ? trafficRes.data.data : null,
    userRankings: userRankRes?.ok && userRankRes.data?.data ? userRankRes.data.data : null,
  }
}

export async function loginWithPassword(target, { username, password, turnstileToken = '' }, timeoutMs = 15000) {
  const baseCandidates = uniqueUrls([target.webSiteUrl, target.siteUrl])
  const encRes = await fetchWithFallback(baseCandidates.map((b) => `${b}/api/user/login/encryption-key`), {}, timeoutMs)
  const payload = { username, password }
  if (encRes?.ok && encRes.data?.success && encRes.data?.data?.enabled && encRes.data.data.public_key) {
    const encrypted = publicEncrypt(
      { key: encRes.data.data.public_key, padding: cryptoConstants.RSA_PKCS1_OAEP_PADDING },
      Buffer.from(password, 'utf8'),
    ).toString('base64')
    delete payload.password
    payload.password_encrypted = encrypted
    payload.encryption_key_id = encRes.data.data.kid
  }

  const query = turnstileToken ? `?turnstile=${encodeURIComponent(turnstileToken)}` : ''
  const res = await fetchWithFallback(
    baseCandidates.map((b) => `${b}/api/user/login${query}`),
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    },
    timeoutMs,
  )
  if (!res?.ok || !res.data?.success) {
    const msg = res?.data?.message || res?.error || `HTTP ${res?.status ?? 0}`
    throw new Error(msg)
  }
  const d = res.data.data || {}
  if (d.required || d.challenge_id || d.methods) {
    return { requiresVerification: true, challenge: d }
  }
  return {
    requiresVerification: false,
    accessToken: d.access_token || '',
    user: d.user || null,
    session: d.session || null,
    cookies: res.setCookie || [],
  }
}

export async function verify2FALogin(target, payload, timeoutMs = 15000) {
  const baseCandidates = uniqueUrls([target.webSiteUrl, target.siteUrl])
  const res = await fetchWithFallback(
    baseCandidates.map((b) => `${b}/api/user/login/2fa`),
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    },
    timeoutMs,
  )
  if (!res?.ok || !res.data?.success) {
    throw new Error(res?.data?.message || res?.error || `HTTP ${res?.status ?? 0}`)
  }
  const d = res.data.data || {}
  return {
    accessToken: d.access_token || '',
    user: d.user || null,
    session: d.session || null,
    cookies: res.setCookie || [],
  }
}

export async function logoutStation(target, timeoutMs = 15000) {
  const baseCandidates = uniqueUrls([target.webSiteUrl, target.siteUrl])
  await fetchWithFallback(
    baseCandidates.map((b) => `${b}/api/user/auth/logout`),
    { method: 'POST', headers: userAuthHeaders(target) },
    timeoutMs,
  ).catch(() => null)
  return { ok: true }
}

export async function fetchUserProfile(target, timeoutMs = 15000) {
  assertUserAuth(target)
  const baseCandidates = uniqueUrls([target.webSiteUrl, target.siteUrl])
  const headers = userAuthHeaders(target)
  const [selfRes, groupsRes, affRes, checkinRes, sessionsRes, modelsRes] = await Promise.all([
    fetchWithFallback(baseCandidates.map((b) => `${b}/api/user/self`), { headers }, timeoutMs),
    fetchWithFallback(baseCandidates.map((b) => `${b}/api/user/self/groups`), { headers }, timeoutMs),
    fetchWithFallback(baseCandidates.map((b) => `${b}/api/user/aff`), { headers }, timeoutMs),
    fetchWithFallback(baseCandidates.map((b) => `${b}/api/user/checkin`), { headers }, timeoutMs),
    fetchWithFallback(baseCandidates.map((b) => `${b}/api/user/sessions`), { headers }, timeoutMs),
    fetchWithFallback(baseCandidates.map((b) => `${b}/api/user/models`), { headers }, timeoutMs),
  ])
  if (!selfRes?.ok || !selfRes.data?.success) {
    throw new Error(selfRes?.data?.message || selfRes?.error || `HTTP ${selfRes?.status ?? 0}`)
  }
  return {
    user: selfRes.data.data,
    groups: groupsRes?.ok && groupsRes.data?.success ? groupsRes.data.data : null,
    affCode: affRes?.ok && affRes.data?.success ? affRes.data.data : null,
    checkin: checkinRes?.ok && checkinRes.data?.success ? checkinRes.data.data : null,
    sessions: sessionsRes?.ok && sessionsRes.data?.success ? sessionsRes.data.data : [],
    userModels: modelsRes?.ok && modelsRes.data?.success ? modelsRes.data.data : [],
  }
}

export async function doUserCheckin(target, turnstileToken = '', timeoutMs = 15000) {
  assertUserAuth(target)
  const baseCandidates = uniqueUrls([target.webSiteUrl, target.siteUrl])
  const query = turnstileToken ? `?turnstile=${encodeURIComponent(turnstileToken)}` : ''
  const res = await fetchWithFallback(
    baseCandidates.map((b) => `${b}/api/user/checkin${query}`),
    { method: 'POST', headers: userAuthHeaders(target) },
    timeoutMs,
  )
  if (!res?.ok || !res.data?.success) {
    throw new Error(res?.data?.message || res?.error || `HTTP ${res?.status ?? 0}`)
  }
  return res.data.data || res.data
}

export async function fetchUserTokens(target, { page = 0, size = 50, keyword = '' } = {}, timeoutMs = 15000) {
  assertUserAuth(target)
  const baseCandidates = uniqueUrls([target.webSiteUrl, target.siteUrl])
  const headers = userAuthHeaders(target)
  const path = keyword.trim()
    ? `/api/token/search?keyword=${encodeURIComponent(keyword.trim())}&p=${page}&size=${size}`
    : `/api/token/?p=${page}&size=${size}`
  const [listRes, autoGroupsRes] = await Promise.all([
    fetchWithFallback(baseCandidates.map((b) => `${b}${path}`), { headers }, timeoutMs),
    fetchWithFallback(baseCandidates.map((b) => `${b}/api/token/auto-groups`), { headers }, timeoutMs),
  ])
  if (!listRes?.ok || !listRes.data?.success) {
    throw new Error(listRes?.data?.message || listRes?.error || `HTTP ${listRes?.status ?? 0}`)
  }
  return {
    page: listRes.data.data,
    autoGroups: autoGroupsRes?.ok && autoGroupsRes.data?.success ? autoGroupsRes.data.data : [],
  }
}

export async function revealUserTokenKey(target, tokenId, timeoutMs = 15000) {
  assertUserAuth(target)
  const baseCandidates = uniqueUrls([target.webSiteUrl, target.siteUrl])
  const res = await fetchWithFallback(
    baseCandidates.map((b) => `${b}/api/token/${tokenId}/key`),
    { method: 'POST', headers: userAuthHeaders(target) },
    timeoutMs,
  )
  if (!res?.ok || !res.data?.success || !res.data?.data?.key) {
    throw new Error(res?.data?.message || res?.error || `HTTP ${res?.status ?? 0}`)
  }
  return res.data.data.key
}

export async function mutateUserToken(target, action, payload = {}, timeoutMs = 15000) {
  assertUserAuth(target)
  const baseCandidates = uniqueUrls([target.webSiteUrl, target.siteUrl])
  const headers = userAuthHeaders(target, { 'content-type': 'application/json' })
  let res
  if (action === 'create') {
    res = await fetchWithFallback(
      baseCandidates.map((b) => `${b}/api/token/`),
      { method: 'POST', headers, body: JSON.stringify(payload) },
      timeoutMs,
    )
  } else if (action === 'update') {
    res = await fetchWithFallback(
      baseCandidates.map((b) => `${b}/api/token/`),
      { method: 'PUT', headers, body: JSON.stringify(payload) },
      timeoutMs,
    )
  } else if (action === 'delete') {
    res = await fetchWithFallback(
      baseCandidates.map((b) => `${b}/api/token/${payload.id}`),
      { method: 'DELETE', headers: userAuthHeaders(target) },
      timeoutMs,
    )
  } else if (action === 'reset_quota') {
    res = await fetchWithFallback(
      baseCandidates.map((b) => `${b}/api/token/${payload.id}/reset-used-quota`),
      { method: 'POST', headers: userAuthHeaders(target) },
      timeoutMs,
    )
  } else {
    throw new Error(`未知令牌操作: ${action}`)
  }
  if (!res?.ok || !res.data?.success) {
    throw new Error(res?.data?.message || res?.error || `HTTP ${res?.status ?? 0}`)
  }
  return res.data
}

export async function fetchUserDashboardLogs(target, { page = 0, size = 30, modelName = '', tokenName = '', group = '', type = 0 } = {}, timeoutMs = 15000) {
  assertUserAuth(target)
  const baseCandidates = uniqueUrls([target.webSiteUrl, target.siteUrl])
  const headers = userAuthHeaders(target)
  const qs = new URLSearchParams({
    p: String(page),
    size: String(size),
    type: String(type || 0),
  })
  if (modelName) qs.set('model_name', modelName)
  if (tokenName) qs.set('token_name', tokenName)
  if (group) qs.set('group', group)

  const [logsRes, statRes, datesRes] = await Promise.all([
    fetchWithFallback(baseCandidates.map((b) => `${b}/api/log/self?${qs.toString()}`), { headers }, timeoutMs),
    fetchWithFallback(baseCandidates.map((b) => `${b}/api/log/self/stat?${qs.toString()}`), { headers }, timeoutMs),
    fetchWithFallback(baseCandidates.map((b) => `${b}/api/data/self`), { headers }, timeoutMs),
  ])
  if (!logsRes?.ok || !logsRes.data?.success) {
    throw new Error(logsRes?.data?.message || logsRes?.error || `HTTP ${logsRes?.status ?? 0}`)
  }
  return {
    logs: logsRes.data.data,
    stat: statRes?.ok && statRes.data?.success ? statRes.data.data : null,
    quotaDates: datesRes?.ok && datesRes.data?.success ? datesRes.data.data : [],
  }
}

export async function fetchBillingAndSubscriptions(target, timeoutMs = 15000) {
  assertUserAuth(target)
  const baseCandidates = uniqueUrls([target.webSiteUrl, target.siteUrl])
  const headers = userAuthHeaders(target)
  const [topupInfo, topups, redemptions, subPlans, subSelf, referrals] = await Promise.all([
    fetchWithFallback(baseCandidates.map((b) => `${b}/api/user/topup/info`), { headers }, timeoutMs),
    fetchWithFallback(baseCandidates.map((b) => `${b}/api/user/topup/self`), { headers }, timeoutMs),
    fetchWithFallback(baseCandidates.map((b) => `${b}/api/user/redemption/self`), { headers }, timeoutMs),
    fetchWithFallback(baseCandidates.map((b) => `${b}/api/subscription/plans`), { headers }, timeoutMs),
    fetchWithFallback(baseCandidates.map((b) => `${b}/api/subscription/self`), { headers }, timeoutMs),
    fetchWithFallback(baseCandidates.map((b) => `${b}/api/user/self/referral-rewards`), { headers }, timeoutMs),
  ])
  return {
    topupInfo: topupInfo?.ok && topupInfo.data?.success ? topupInfo.data.data : null,
    topups: topups?.ok && topups.data?.success ? topups.data.data : [],
    redemptions: redemptions?.ok && redemptions.data?.success ? redemptions.data.data : [],
    subscriptionPlans: subPlans?.ok && subPlans.data?.success ? subPlans.data.data : [],
    subscriptionSelf: subSelf?.ok && subSelf.data?.success ? subSelf.data.data : null,
    referrals: referrals?.ok && referrals.data?.success ? referrals.data.data : [],
  }
}

export async function redeemCode(target, key, turnstileToken = '', timeoutMs = 15000) {
  assertUserAuth(target)
  const baseCandidates = uniqueUrls([target.webSiteUrl, target.siteUrl])
  const query = turnstileToken ? `?turnstile=${encodeURIComponent(turnstileToken)}` : ''
  const res = await fetchWithFallback(
    baseCandidates.map((b) => `${b}/api/user/topup${query}`),
    {
      method: 'POST',
      headers: userAuthHeaders(target, { 'content-type': 'application/json' }),
      body: JSON.stringify({ key }),
    },
    timeoutMs,
  )
  if (!res?.ok || !res.data?.success) {
    throw new Error(res?.data?.message || res?.error || `HTTP ${res?.status ?? 0}`)
  }
  return res.data
}

export async function transferAffQuota(target, quota, timeoutMs = 15000) {
  assertUserAuth(target)
  const baseCandidates = uniqueUrls([target.webSiteUrl, target.siteUrl])
  const res = await fetchWithFallback(
    baseCandidates.map((b) => `${b}/api/user/aff_transfer`),
    {
      method: 'POST',
      headers: userAuthHeaders(target, { 'content-type': 'application/json' }),
      body: JSON.stringify({ quota: Number(quota) }),
    },
    timeoutMs,
  )
  if (!res?.ok || !res.data?.success) {
    throw new Error(res?.data?.message || res?.error || `HTTP ${res?.status ?? 0}`)
  }
  return res.data
}

export async function updateSubscriptionAction(target, action, payload = {}, timeoutMs = 15000) {
  assertUserAuth(target)
  const baseCandidates = uniqueUrls([target.webSiteUrl, target.siteUrl])
  const headers = userAuthHeaders(target, { 'content-type': 'application/json' })
  let res
  if (action === 'preference') {
    res = await fetchWithFallback(
      baseCandidates.map((b) => `${b}/api/subscription/self/preference`),
      { method: 'PUT', headers, body: JSON.stringify({ billing_preference: payload.billing_preference }) },
      timeoutMs,
    )
  } else if (action === 'renewal') {
    res = await fetchWithFallback(
      baseCandidates.map((b) => `${b}/api/subscription/self/${payload.id}/renewal`),
      { method: 'PUT', headers, body: JSON.stringify({ auto_renew: Boolean(payload.auto_renew) }) },
      timeoutMs,
    )
  } else {
    throw new Error(`未知订阅操作: ${action}`)
  }
  if (!res?.ok || !res.data?.success) {
    throw new Error(res?.data?.message || res?.error || `HTTP ${res?.status ?? 0}`)
  }
  return res.data
}

export async function fetchBalance(target, timeoutMs = 15000) {
  const result = {
    siteUrl: target.siteUrl,
    keySource: target.keySource,
    keyPreview: target.keyPreview,
    matchedProvider: target.matchedProvider,
    keyBalance: null,
    tokenUsage: null,
    accountBalance: null,
    errors: [],
  }

  const baseCandidates = uniqueUrls([target.siteUrl, target.webSiteUrl])

  if (target.apiKey) {
    const headers = { authorization: `Bearer ${target.apiKey}` }
    const [subRes, usageRes, tokenUsageRes] = await Promise.all([
      fetchWithFallback(baseCandidates.map((b) => `${b}/v1/dashboard/billing/subscription`), { headers }, timeoutMs),
      fetchWithFallback(baseCandidates.map((b) => `${b}/v1/dashboard/billing/usage`), { headers }, timeoutMs),
      fetchWithFallback(baseCandidates.map((b) => `${b}/api/usage/token/`), { headers }, timeoutMs),
    ])

    if (subRes?.ok && subRes.data && !subRes.data.error) {
      const hardLimitUsd = Number(subRes.data.hard_limit_usd ?? subRes.data.soft_limit_usd ?? 0)
      const totalUsageCents = usageRes?.ok && usageRes.data && !usageRes.data.error
        ? Number(usageRes.data.total_usage ?? 0)
        : null
      const usedUsd = totalUsageCents !== null ? totalUsageCents / 100 : null
      const remainUsd = usedUsd !== null ? Math.max(0, hardLimitUsd - usedUsd) : null
      result.keyBalance = {
        totalUsd: Number(hardLimitUsd.toFixed(6)),
        usedUsd: usedUsd !== null ? Number(usedUsd.toFixed(6)) : null,
        remainUsd: remainUsd !== null ? Number(remainUsd.toFixed(6)) : null,
        accessUntil: Number(subRes.data.access_until || 0),
        endpoint: subRes.url,
      }
    } else {
      const msg = subRes?.data?.error?.message || subRes?.data?.message || subRes?.error || `HTTP ${subRes?.status ?? 0}`
      result.errors.push(`Key 余额查询失败: ${msg}`)
    }

    if (tokenUsageRes?.ok && tokenUsageRes.data?.data) {
      const tu = tokenUsageRes.data.data
      const qPerUnit = 500000
      result.tokenUsage = {
        name: tu.name || '',
        unlimitedQuota: Boolean(tu.unlimited_quota),
        modelLimitsEnabled: Boolean(tu.model_limits_enabled),
        modelLimits: tu.model_limits && typeof tu.model_limits === 'object' ? Object.keys(tu.model_limits) : [],
        expiresAt: Number(tu.expires_at || 0),
        totalGrantedUsd: Number((Number(tu.total_granted || 0) / qPerUnit).toFixed(6)),
        totalUsedUsd: Number((Number(tu.total_used || 0) / qPerUnit).toFixed(6)),
        totalAvailableUsd: Number((Number(tu.total_available || 0) / qPerUnit).toFixed(6)),
        userQuota: tu.user_quota ? {
          remainUsd: Number((Number(tu.user_quota.total_available || 0) / qPerUnit).toFixed(6)),
          usedUsd: Number((Number(tu.user_quota.total_used || 0) / qPerUnit).toFixed(6)),
        } : null,
      }
    }
  } else {
    result.errors.push('未找到可用于该站点的 API Key（可在设置或面板中补充，或检查 DSH 模型配置）')
  }

  if (target.accessToken || target.cookie) {
    const selfRes = await fetchWithFallback(
      baseCandidates.map((b) => `${b}/api/user/self`),
      { headers: userAuthHeaders(target) },
      timeoutMs,
    )
    if (selfRes?.ok && selfRes.data?.success && selfRes.data?.data) {
      const u = selfRes.data.data
      const quotaPerUnit = 500000
      result.accountBalance = {
        username: u.username || '',
        group: u.group || 'default',
        quota: Number(u.quota ?? 0),
        usedQuota: Number(u.used_quota ?? 0),
        requestCount: Number(u.request_count ?? 0),
        affQuota: Number(u.aff_quota ?? 0),
        remainUsdEst: Number((Number(u.quota ?? 0) / quotaPerUnit).toFixed(4)),
        usedUsdEst: Number((Number(u.used_quota ?? 0) / quotaPerUnit).toFixed(4)),
      }
    } else if (selfRes) {
      result.errors.push(`账户信息查询失败: ${selfRes.data?.message || selfRes.error || `HTTP ${selfRes.status}`}`)
    }
  }

  return result
}

export async function fetchAggregatedPricing(target, options = {}, timeoutMs = 15000) {
  const hours = Number(options.hours) > 0 ? Number(options.hours) : 24
  const selectedGroup = typeof options.group === 'string' ? options.group.trim() : ''
  const baseCandidates = uniqueUrls([target.webSiteUrl, target.siteUrl])

  const pricingHeaders = userAuthHeaders(target)
  const keyHeaders = target.apiKey ? { authorization: `Bearer ${target.apiKey}` } : null

  const [pricingRes, perfRes, rankingsRes, modelsRes, balanceRes] = await Promise.all([
    fetchWithFallback(baseCandidates.map((b) => `${b}/api/pricing`), { headers: pricingHeaders }, timeoutMs),
    fetchWithFallback(baseCandidates.map((b) => `${b}/api/perf-metrics/summary?hours=${hours}`), { headers: pricingHeaders }, timeoutMs),
    fetchWithFallback(baseCandidates.map((b) => `${b}/api/rankings`), { headers: pricingHeaders }, timeoutMs),
    keyHeaders
      ? fetchWithFallback(uniqueUrls([target.siteUrl, target.webSiteUrl]).map((b) => `${b}/v1/models`), { headers: keyHeaders }, timeoutMs)
      : Promise.resolve(null),
    options.includeBalance === false ? Promise.resolve(null) : fetchBalance(target, timeoutMs),
  ])

  const warnings = [...(balanceRes?.errors || [])]

  if (!pricingRes?.ok || !pricingRes.data?.success) {
    const msg = pricingRes?.data?.message || pricingRes?.error || `HTTP ${pricingRes?.status ?? 0}`
    throw new Error(`拉取 /api/pricing 失败 (${pricingRes?.url || target.siteUrl}): ${msg}`)
  }

  const pData = pricingRes.data
  const vendorsMap = new Map()
  for (const v of pData.vendors || []) {
    if (v && v.id != null) vendorsMap.set(v.id, v.name || '')
  }

  const perfMap = new Map()
  if (perfRes?.ok && perfRes.data?.data?.models) {
    for (const m of perfRes.data.data.models) {
      if (m?.model_name) perfMap.set(m.model_name, m)
    }
  } else if (perfRes && !perfRes.ok) {
    warnings.push(`可用性指标拉取失败: ${perfRes.error || `HTTP ${perfRes.status}`}`)
  }

  const allowedSet = new Set()
  let keyModelsLoaded = false
  if (modelsRes?.ok && Array.isArray(modelsRes.data?.data)) {
    keyModelsLoaded = true
    for (const m of modelsRes.data.data) {
      if (m?.id) allowedSet.add(m.id)
    }
  } else if (modelsRes && !modelsRes.ok) {
    warnings.push(`当前 Key 模型权限拉取失败 (/v1/models): ${modelsRes.data?.error?.message || modelsRes.error || `HTTP ${modelsRes.status}`}`)
  }

  const rankIndexMap = (arr) => {
    const map = new Map()
    if (Array.isArray(arr)) {
      arr.forEach((name, idx) => {
        if (typeof name === 'string' && !map.has(name)) map.set(name, idx + 1)
      })
    }
    return map
  }
  const modelOrder = pData.model_order && typeof pData.model_order === 'object' ? pData.model_order : {}
  const recRankMap = rankIndexMap(modelOrder.recommended)
  const reqRankMap = rankIndexMap(modelOrder.requests)
  const tokRankMap = rankIndexMap(modelOrder.tokens)

  const rankingsData = rankingsRes?.ok && rankingsRes.data?.success && rankingsRes.data?.data ? rankingsRes.data.data : null
  const rankingModelMap = new Map()
  if (Array.isArray(rankingsData?.models)) {
    for (const r of rankingsData.models) {
      if (r?.model_name) rankingModelMap.set(r.model_name, r)
    }
  }

  const groupRatio = pData.group_ratio || {}
  const usableGroup = pData.usable_group || {}
  const rawModels = Array.isArray(pData.data) ? pData.data : []

  const models = rawModels.map((item) => {
    const enableGroups = Array.isArray(item.enable_groups) ? item.enable_groups : []
    const calcGroup = selectedGroup && enableGroups.includes(selectedGroup)
      ? selectedGroup
      : (enableGroups.includes('default') ? 'default' : (enableGroups[0] || 'default'))

    const price = computeModelPrice(item, calcGroup, groupRatio)
    const perf = perfMap.get(item.model_name)
    const rk = rankingModelMap.get(item.model_name)
    const keyAllowed = keyModelsLoaded ? allowedSet.has(item.model_name) : null

    return {
      modelName: item.model_name,
      vendorId: item.vendor_id ?? null,
      vendorName: vendorsMap.get(item.vendor_id) || item.owner_by || '',
      description: item.description || '',
      tags: item.tags ? String(item.tags).split(',').map((s) => s.trim()).filter(Boolean) : [],
      enableGroups,
      supportedEndpoints: Array.isArray(item.supported_endpoint_types) ? item.supported_endpoint_types : [],
      billingMode: item.billing_mode || 'standard',
      billingExpr: item.billing_expr || '',
      keyAllowed,
      price,
      groupPrices: Object.fromEntries(
        enableGroups.map((g) => [g, computeModelPrice(item, g, groupRatio)]),
      ),
      usage: {
        recommendedRank: recRankMap.get(item.model_name) ?? null,
        requestsRank: reqRankMap.get(item.model_name) ?? null,
        tokensRank: tokRankMap.get(item.model_name) ?? null,
        leaderboardRank: rk?.rank ?? null,
        previousRank: rk?.previous_rank ?? null,
        share: rk?.share != null ? Number(rk.share) : null,
        totalTokens: rk?.total_tokens != null ? Number(rk.total_tokens) : null,
        growthPct: rk?.growth_pct != null ? Number(rk.growth_pct) : null,
      },
      perf: perf
        ? {
            successRate: Number(perf.success_rate ?? 0),
            avgLatencyMs: Number(perf.avg_latency_ms ?? 0),
            avgTps: Number(perf.avg_tps ?? 0),
            series: Array.isArray(perf.recent_success_series) ? perf.recent_success_series : [],
          }
        : null,
    }
  })

  const pricingNames = new Set(models.map((m) => m.modelName))
  const extraAllowedModels = [...allowedSet].filter((id) => !pricingNames.has(id))

  return {
    siteUrl: target.siteUrl,
    pricingEndpoint: pricingRes.url,
    fetchedAt: new Date().toISOString(),
    keySource: target.keySource,
    keyPreview: target.keyPreview,
    matchedProvider: target.matchedProvider,
    keyModelsLoaded,
    allowedModelCount: allowedSet.size,
    extraAllowedModels,
    balance: balanceRes ? {
      keyBalance: balanceRes.keyBalance,
      tokenUsage: balanceRes.tokenUsage,
      accountBalance: balanceRes.accountBalance,
    } : null,
    summary: perfRes?.data?.data?.summary || null,
    rankings: rankingsData ? {
      models: Array.isArray(rankingsData.models) ? rankingsData.models : [],
      vendors: Array.isArray(rankingsData.vendors) ? rankingsData.vendors : [],
    } : null,
    hasRecommendedOrder: recRankMap.size > 0,
    hasRequestsOrder: reqRankMap.size > 0,
    hasTokensOrder: tokRankMap.size > 0,
    groups: Object.keys(groupRatio).map((name) => ({
      name,
      ratio: groupRatio[name],
      description: usableGroup[name] || pData.model_square_group_descriptions?.[name] || '',
    })),
    autoGroups: Array.isArray(pData.auto_groups) ? pData.auto_groups : [],
    subscriptionGroups: Array.isArray(pData.subscription_groups) ? pData.subscription_groups : [],
    models,
    warnings,
  }
}

export async function fetchTokenLogs(target, timeoutMs = 15000) {
  if (!target.apiKey) {
    throw new Error('未配置可用的 API Key，无法拉取 /api/log/token')
  }
  const baseCandidates = uniqueUrls([target.webSiteUrl, target.siteUrl])
  const headers = { authorization: `Bearer ${target.apiKey}` }
  const res = await fetchWithFallback(
    baseCandidates.map((b) => `${b}/api/log/token`),
    { headers },
    timeoutMs,
  )
  if (!res?.ok || !res.data?.success) {
    const msg = res?.data?.message || res?.data?.error?.message || res?.error || `HTTP ${res?.status ?? 0}`
    throw new Error(`拉取 /api/log/token 失败: ${msg}`)
  }

  const rawLogs = Array.isArray(res.data.data) ? res.data.data : []
  const qPerUnit = 500000
  let totalQuota = 0
  let totalPromptTokens = 0
  let totalCompletionTokens = 0
  let totalCacheTokens = 0
  let frtSum = 0
  let frtCount = 0
  const byModel = new Map()

  const logs = rawLogs.map((row) => {
    let other = {}
    if (typeof row.other === 'string' && row.other.trim().startsWith('{')) {
      try { other = JSON.parse(row.other) } catch {}
    }
    const quota = Number(row.quota || 0)
    const promptTokens = Number(row.prompt_tokens || 0)
    const completionTokens = Number(row.completion_tokens || 0)
    const cacheTokens = Number(other.cache_tokens || 0)
    const frt = typeof other.frt === 'number' && other.frt >= 0 ? other.frt : null
    const status = other.stream_status?.status || (row.type === 2 ? 'ok' : 'other')
    const endError = other.stream_status?.end_error || ''

    totalQuota += quota
    totalPromptTokens += promptTokens
    totalCompletionTokens += completionTokens
    totalCacheTokens += cacheTokens
    if (frt !== null) {
      frtSum += frt
      frtCount += 1
    }

    const mName = row.model_name || 'unknown'
    const prev = byModel.get(mName) || { modelName: mName, count: 0, quota: 0, tokens: 0 }
    prev.count += 1
    prev.quota += quota
    prev.tokens += promptTokens + completionTokens
    byModel.set(mName, prev)

    return {
      id: row.id,
      createdAt: Number(row.created_at || 0),
      tokenName: row.token_name || '',
      modelName: mName,
      returnedModel: other.response_model?.returned_model || '',
      group: row.group || other.billing_group || '',
      quota,
      costUsd: Number((quota / qPerUnit).toFixed(6)),
      promptTokens,
      completionTokens,
      cacheTokens,
      useTimeSec: Number(row.use_time || 0),
      frtMs: frt,
      isStream: Boolean(row.is_stream),
      reasoningEffort: other.reasoning_effort || '',
      billingMode: other.billing_mode || '',
      matchedTier: other.matched_tier || '',
      status,
      endError,
      requestId: row.request_id || '',
      userAgent: row.user_agent || '',
    }
  })

  const modelStats = [...byModel.values()]
    .map((m) => ({ ...m, costUsd: Number((m.quota / qPerUnit).toFixed(6)) }))
    .sort((a, b) => b.count - a.count)

  return {
    siteUrl: target.siteUrl,
    endpoint: res.url,
    keySource: target.keySource,
    keyPreview: target.keyPreview,
    summary: {
      count: logs.length,
      totalCostUsd: Number((totalQuota / qPerUnit).toFixed(6)),
      totalPromptTokens,
      totalCompletionTokens,
      totalCacheTokens,
      avgFrtMs: frtCount > 0 ? Math.round(frtSum / frtCount) : null,
    },
    modelStats,
    logs,
  }
}

export async function probeModel(target, modelName, timeoutMs = 15000) {
  if (!target.apiKey) {
    throw new Error('未配置可用的 API Key，无法实测模型')
  }
  if (!modelName) {
    throw new Error('model 不能为空')
  }
  const baseCandidates = uniqueUrls([target.siteUrl, target.webSiteUrl])
  const started = Date.now()
  let last = null
  for (const b of baseCandidates) {
    const url = `${b}/v1/chat/completions`
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const res = await fetch(url, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${target.apiKey}`,
        },
        body: JSON.stringify({
          model: modelName,
          messages: [{ role: 'user', content: 'hi' }],
          max_tokens: 1,
          stream: false,
        }),
      })
      const latencyMs = Date.now() - started
      const text = await res.text()
      let data = null
      try { data = JSON.parse(text) } catch {}
      if (res.ok && data && !data.error) {
        return {
          ok: true,
          status: res.status,
          latencyMs,
          endpoint: url,
          requestedModel: modelName,
          returnedModel: data.model || modelName,
          usage: data.usage || null,
        }
      }
      last = {
        ok: false,
        status: res.status,
        latencyMs,
        endpoint: url,
        requestedModel: modelName,
        error: data?.error?.message || data?.message || text.slice(0, 240) || `HTTP ${res.status}`,
      }
      if (res.status !== 404) return last
    } catch (err) {
      last = {
        ok: false,
        status: 0,
        latencyMs: Date.now() - started,
        endpoint: url,
        requestedModel: modelName,
        error: err?.name === 'AbortError' ? `请求超时 (${timeoutMs}ms)` : String(err?.message ?? err),
      }
    } finally {
      clearTimeout(timer)
    }
  }
  return last || { ok: false, status: 0, latencyMs: Date.now() - started, requestedModel: modelName, error: '请求失败' }
}
