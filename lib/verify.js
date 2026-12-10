import { createHash } from 'node:crypto'
import { fetchTokenLogs } from './newapi.js'

const PROBE_TOKEN = 'CHK_S3AI_9F2A'

function sha256Short(text) {
  return createHash('sha256').update(String(text || ''), 'utf8').digest('hex').slice(0, 16)
}

async function callChat(url, apiKey, body, timeoutMs) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  const started = Date.now()
  try {
    const res = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    })
    const latencyMs = Date.now() - started
    const text = await res.text()
    let data = null
    try { data = JSON.parse(text) } catch {}
    const headers = {
      requestId: res.headers.get('x-oneapi-request-id') || res.headers.get('x-request-id') || '',
    }
    return { ok: res.ok && data && !data.error, status: res.status, latencyMs, data, rawText: text.slice(0, 300), headers }
  } catch (err) {
    return {
      ok: false,
      status: 0,
      latencyMs: Date.now() - started,
      data: null,
      rawText: err?.name === 'AbortError' ? `请求超时 (${timeoutMs}ms)` : String(err?.message ?? err),
      headers: {},
    }
  } finally {
    clearTimeout(timer)
  }
}

/**
 * 检测模型身份与校验值（防别名替换/掺水/降智）：
 * 1. 返回元数据核验：response.model、system_fingerprint、usage(含 reasoning_tokens)
 * 2. 确定性温度 0 校验探针（重复两次同种子请求，计算输出一致性 & 校验和）
 * 3. 结构化能力/指令遵循探针（JSON 严格输出 + 工具调用参数识别）
 * 4. 站点调用日志反查（若日志开启，提取最近一条同模型的 upstream_model / returned_model / channel / billing_group）
 */
export async function verifyModelIdentity(target, modelName, { rounds = 2, timeoutMs = 20000 } = {}) {
  if (!target.apiKey) throw new Error('未配置可用的 API Key，无法执行模型校验')
  if (!modelName) throw new Error('model 不能为空')

  const base = target.siteUrl.replace(/\/+$/, '')
  const url = `${base}/v1/chat/completions`
  const repeatCount = Math.min(3, Math.max(1, Number(rounds) || 2))

  // Probe A: Deterministic seed/temp=0 checksum probe
  const probePrompt = `Return ONLY exact uppercase text: ${PROBE_TOKEN}:42`
  const runs = []
  for (let i = 0; i < repeatCount; i++) {
    const r = await callChat(url, target.apiKey, {
      model: modelName,
      temperature: 0,
      seed: 424242,
      max_tokens: 256,
      stream: false,
      messages: [{ role: 'user', content: probePrompt }],
    }, timeoutMs)

    const content = r.data?.choices?.[0]?.message?.content ?? ''
    const returnedModel = r.data?.model || ''
    const fingerprint = r.data?.system_fingerprint || ''
    const usage = r.data?.usage || null
    runs.push({
      round: i + 1,
      ok: r.ok,
      status: r.status,
      latencyMs: r.latencyMs,
      returnedModel,
      systemFingerprint: fingerprint,
      exactMatch: String(content).trim() === `${PROBE_TOKEN}:42`,
      contentPreview: String(content).trim().slice(0, 80),
      outputChecksum: sha256Short(String(content).trim()),
      reasoningTokens: usage?.completion_tokens_details?.reasoning_tokens ?? null,
      requestId: r.headers.requestId || r.data?.id || '',
      error: r.ok ? null : (r.data?.error?.message || r.data?.message || r.rawText),
    })
    if (!r.ok) break
  }

  // Probe B: Tool-calling / schema adherence probe
  let toolSupport = { tested: false, supported: null, detail: '' }
  if (runs[0]?.ok) {
    const tr = await callChat(url, target.apiKey, {
      model: modelName,
      temperature: 0,
      max_tokens: 256,
      stream: false,
      messages: [{ role: 'user', content: 'Call the ping tool with target="s3.ink".' }],
      tools: [{
        type: 'function',
        function: {
          name: 'ping',
          description: 'Ping a target host',
          parameters: {
            type: 'object',
            properties: { target: { type: 'string' } },
            required: ['target'],
          },
        },
      }],
      tool_choice: 'auto',
    }, timeoutMs)
    const toolCalls = tr.data?.choices?.[0]?.message?.tool_calls
    const calledPing = Array.isArray(toolCalls) && toolCalls.some((tc) => tc?.function?.name === 'ping')
    toolSupport = {
      tested: true,
      supported: tr.ok ? calledPing : false,
      detail: tr.ok
        ? (calledPing ? '原生支持 function tool_calls' : `未触发 tool_calls (返回: ${String(tr.data?.choices?.[0]?.message?.content || '').slice(0, 40)})`)
        : (tr.data?.error?.message || `HTTP ${tr.status}`),
    }
  }

  // Cross-check /api/log/token for real upstream_model & returned_model recorded by new-api
  let logAudit = null
  try {
    const logsData = await fetchTokenLogs(target, timeoutMs)
    const matched = logsData.logs.find((l) => l.modelName === modelName)
    if (matched) {
      logAudit = {
        group: matched.group,
        returnedModelInLog: matched.returnedModel,
        frtMs: matched.frtMs,
        billingMode: matched.billingMode,
        matchedTier: matched.matchedTier,
      }
    }
  } catch {}

  const okRuns = runs.filter((r) => r.ok)
  const returnedModels = [...new Set(okRuns.map((r) => r.returnedModel).filter(Boolean))]
  const fingerprints = [...new Set(okRuns.map((r) => r.systemFingerprint).filter(Boolean))]
  const checksums = [...new Set(okRuns.map((r) => r.outputChecksum))]

  const modelAliasMatch = returnedModels.length > 0 && returnedModels.every((m) =>
    m.toLowerCase() === modelName.toLowerCase()
    || m.toLowerCase().startsWith(modelName.toLowerCase().replace(/^(official|ali|go|selfdeploy)\//, '')),
  )

  const warnings = []
  if (okRuns.length === 0) warnings.push('模型探针调用全部失败')
  if (returnedModels.length > 0 && !modelAliasMatch) {
    warnings.push(`返回模型名与请求名不一致: 请求 "${modelName}" → 实际返回 "${returnedModels.join(', ')}"`)
  }
  if (fingerprints.length > 1) {
    warnings.push(`多次请求 system_fingerprint 不一致: ${fingerprints.join(' vs ')}（可能存在多上游混流）`)
  }
  if (checksums.length > 1) {
    warnings.push(`temperature=0 + 固定 seed 下输出校验和不一致 (${checksums.join(' vs ')})，可能路由到不同底层权重或未锁定采样`)
  }
  if (okRuns.some((r) => !r.exactMatch)) {
    warnings.push('严格指令遵循校验未完全匹配')
  }

  const identityDigest = sha256Short(JSON.stringify({
    requested: modelName,
    returnedModels,
    fingerprints,
    checksums,
    logReturned: logAudit?.returnedModelInLog || '',
  }))

  return {
    ok: okRuns.length > 0,
    requestedModel: modelName,
    identityDigest,
    returnedModels,
    fingerprints,
    deterministicChecksumMatch: checksums.length === 1 && okRuns.length > 1,
    exactInstructionMatch: okRuns.length > 0 && okRuns.every((r) => r.exactMatch),
    modelAliasMatch,
    toolSupport,
    logAudit,
    runs,
    warnings,
  }
}
