import { resolveEffectiveTarget } from './config.js'
import {
  fetchAggregatedPricing,
  fetchBalance,
  fetchSitePublicInfo,
  fetchTokenLogs,
  fetchUserProfile,
  fetchUserTokens,
  probeModel,
} from './newapi.js'
import {
  applyDshSync,
  getDshSyncState,
  previewDshSync,
  setDshDefaultModel,
} from './dsh_sync.js'
import { recommendDriverModels } from './recommender.js'
import { verifyModelIdentity } from './verify.js'

const OUTPUT_SCHEMA = {
  schema: {
    type: 'object',
    additionalProperties: false,
    properties: {
      ok: { type: 'boolean' },
      message: { type: 'string' },
    },
    required: ['ok', 'message'],
  },
  render: (_args, value) => [{ type: 'text', text: String(value?.message ?? '') }],
}

export function installTools(ctx, config) {
  const d1 = ctx.tools.register({
    name: 'newapi_balance',
    description: '查询 new-api 中转站（默认自动复用 DSH 模型配置中的 s3ai-auto / s3.ink Key）当前 Key 的总额度、已用额度、剩余额度及账号信息；支持通过 site_url 随时切换站点。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        site_url: {
          type: 'string',
          description: '可选，覆盖当前中转站 URL，例如 https://s3.ink 或其他 new-api 站点地址。',
        },
        provider_id: {
          type: 'string',
          description: '可选，指定复用 DSH 已配置的哪个 Provider（例如 s3ai-auto）。',
        },
      },
    },
    output: OUTPUT_SCHEMA,
    async execute(args = {}) {
      try {
        const target = await resolveEffectiveTarget(ctx, config, {
          siteUrl: args.site_url,
          providerId: args.provider_id,
        })
        const bal = await fetchBalance(target, config.requestTimeoutMs)
        const lines = [
          `站点: ${bal.siteUrl}`,
          `Key 来源: ${bal.keySource}${bal.keyPreview ? ` (${bal.keyPreview})` : ''}`,
        ]
        if (bal.keyBalance) {
          lines.push(
            `Key 总额度: $${bal.keyBalance.totalUsd}`,
            `Key 已用: $${bal.keyBalance.usedUsd ?? '未知'}`,
            `Key 剩余: $${bal.keyBalance.remainUsd ?? '未知'}`,
          )
          if (bal.keyBalance.accessUntil > 0) {
            lines.push(`过期时间: ${new Date(bal.keyBalance.accessUntil * 1000).toISOString()}`)
          }
        }
        if (bal.tokenUsage) {
          const tu = bal.tokenUsage
          lines.push(
            `令牌名称: ${tu.name || '-'} | 无限额度: ${tu.unlimitedQuota ? '是' : '否'} | 模型白名单: ${tu.modelLimitsEnabled ? (tu.modelLimits.join(',') || '空') : '未限制'}`,
          )
          if (tu.userQuota) {
            lines.push(`所属账号余额(/api/usage/token): 剩余 $${tu.userQuota.remainUsd} | 已用 $${tu.userQuota.usedUsd}`)
          }
        }
        if (bal.accountBalance) {
          lines.push(
            `账户(${bal.accountBalance.username}): 分组 ${bal.accountBalance.group} | 剩余约 $${bal.accountBalance.remainUsdEst} | 已用约 $${bal.accountBalance.usedUsdEst}`,
          )
        }
        if (bal.errors.length > 0) {
          lines.push(`提示: ${bal.errors.join('; ')}`)
        }
        return { ok: Boolean(bal.keyBalance || bal.accountBalance), message: lines.join('\n') }
      } catch (err) {
        return { ok: false, message: `查询失败: ${err?.message ?? err}` }
      }
    },
  })

  const d2 = ctx.tools.register({
    name: 'newapi_pricing',
    description: '拉取并聚合 new-api /pricing 全量数据：模型价格（按分组折算美元单价）、24h 可用性成功率与延迟、分组列表，以及当前 Key 是否有权限使用该模型。支持 site_url 随时切换站点。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        site_url: {
          type: 'string',
          description: '可选，覆盖当前中转站 URL，例如 https://s3.ink。',
        },
        provider_id: {
          type: 'string',
          description: '可选，指定复用 DSH 已配置的 Provider ID。',
        },
        group: {
          type: 'string',
          description: '可选，按指定分组计算价格并过滤（如 default、CodexPro、ClaudeMax）。',
        },
        only_allowed: {
          type: 'boolean',
          description: '是否仅返回当前 Key 有权限调用的模型（默认 false）。',
        },
        search: {
          type: 'string',
          description: '可选，按模型名或厂商模糊过滤。',
        },
        min_success_rate: {
          type: 'number',
          description: '可选，最低 24h 成功率过滤（0-100）。',
        },
        sort_by: {
          type: 'string',
          enum: ['requests_rank', 'tokens_rank', 'share_desc', 'success_desc', 'tps_desc', 'latency_asc', 'price_asc', 'default'],
          description: '可选排序方式：requests_rank(按请求量)、tokens_rank(按Token量)、share_desc(按使用率份额)、success_desc(成功率)、tps_desc(吞吐)、latency_asc(延迟)、price_asc(价格)。',
        },
        limit: {
          type: 'integer',
          description: '最多返回条数，默认 30，最大 200。',
        },
      },
    },
    output: OUTPUT_SCHEMA,
    async execute(args = {}) {
      try {
        const target = await resolveEffectiveTarget(ctx, config, {
          siteUrl: args.site_url,
          providerId: args.provider_id,
        })
        const data = await fetchAggregatedPricing(target, {
          group: args.group || '',
          includeBalance: true,
        }, config.requestTimeoutMs)

        let list = data.models
        if (args.group) {
          list = list.filter((m) => m.enableGroups.includes(args.group))
        }
        if (args.only_allowed && data.keyModelsLoaded) {
          list = list.filter((m) => m.keyAllowed === true)
        }
        if (args.search) {
          const kw = String(args.search).toLowerCase()
          list = list.filter((m) =>
            m.modelName.toLowerCase().includes(kw) || m.vendorName.toLowerCase().includes(kw),
          )
        }
        if (typeof args.min_success_rate === 'number') {
          list = list.filter((m) => (m.perf?.successRate ?? -1) >= args.min_success_rate)
        }

        const rankOrInf = (v) => (typeof v === 'number' && v > 0 ? v : 1e9)
        const pVal = (m) => m.price?.quotaType === 'per_call' ? (m.price.perCallUsd ?? 1e9) : (m.price?.inputPer1MUsd ?? 1e9)
        const sortBy = args.sort_by || 'requests_rank'
        if (sortBy === 'requests_rank') {
          list = [...list].sort((a, b) => rankOrInf(a.usage?.requestsRank) - rankOrInf(b.usage?.requestsRank))
        } else if (sortBy === 'tokens_rank') {
          list = [...list].sort((a, b) => rankOrInf(a.usage?.tokensRank) - rankOrInf(b.usage?.tokensRank))
        } else if (sortBy === 'share_desc') {
          list = [...list].sort((a, b) => (b.usage?.share ?? -1) - (a.usage?.share ?? -1) || rankOrInf(a.usage?.tokensRank) - rankOrInf(b.usage?.tokensRank))
        } else if (sortBy === 'success_desc') {
          list = [...list].sort((a, b) => (b.perf?.successRate ?? -1) - (a.perf?.successRate ?? -1))
        } else if (sortBy === 'tps_desc') {
          list = [...list].sort((a, b) => (b.perf?.avgTps ?? -1) - (a.perf?.avgTps ?? -1))
        } else if (sortBy === 'latency_asc') {
          list = [...list].sort((a, b) => (a.perf?.avgLatencyMs ?? 1e9) - (b.perf?.avgLatencyMs ?? 1e9))
        } else if (sortBy === 'price_asc') {
          list = [...list].sort((a, b) => pVal(a) - pVal(b))
        }

        const cap = Math.min(200, Math.max(1, Number(args.limit) || 30))
        const sliced = list.slice(0, cap)

        const header = [
          `站点: ${data.siteUrl} | Key来源: ${data.keySource} | 总模型: ${data.models.length} | 当前Key可用: ${data.keyModelsLoaded ? data.allowedModelCount : '未鉴权'} | 匹配: ${list.length}（展示前 ${sliced.length} 条）`,
        ]
        if (data.balance?.keyBalance) {
          header.push(`余额: 剩余 $${data.balance.keyBalance.remainUsd ?? '?'} / 总额 $${data.balance.keyBalance.totalUsd}`)
        }
        if (data.groups.length > 0) {
          header.push(`分组倍率: ${data.groups.map((g) => `${g.name}(${g.ratio}x)`).join(', ')}`)
        }

        const rows = sliced.map((m) => {
          const perm = m.keyAllowed === null ? '?' : (m.keyAllowed ? '✓' : '✗')
          const priceStr = m.price.quotaType === 'per_call'
            ? `$${m.price.perCallUsd}/次 [${m.price.group}]`
            : `入$${m.price.inputPer1MUsd} / 出$${m.price.outputPer1MUsd} /1M [${m.price.group}]`
          const perfStr = m.perf
            ? `可用 ${m.perf.successRate}% | ${Math.round(m.perf.avgLatencyMs)}ms | ${m.perf.avgTps} tok/s`
            : '无指标'
          const expr = m.billingMode === 'tiered_expr' ? ' [阶梯计费]' : ''
          return `- [${perm}] ${m.modelName} | ${priceStr}${expr} | ${perfStr} | 分组: ${m.enableGroups.join(',')}`
        })

        if (data.warnings.length > 0) {
          rows.push(`\n提示: ${data.warnings.join('; ')}`)
        }

        return { ok: true, message: [...header, ...rows].join('\n') }
      } catch (err) {
        return { ok: false, message: `拉取失败: ${err?.message ?? err}` }
      }
    },
  })

  const d3 = ctx.tools.register({
    name: 'newapi_logs',
    description: '通过当前 API Key 拉取 new-api /api/log/token 调用日志，汇总近期消耗金额、缓存命中、首字延迟(FRT)及各模型调用分布。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        site_url: { type: 'string', description: '可选，覆盖当前中转站 URL。' },
        provider_id: { type: 'string', description: '可选，指定复用 DSH 已配置的 Provider ID。' },
        model: { type: 'string', description: '可选，按模型名过滤日志。' },
        limit: { type: 'integer', description: '展示最近条数，默认 20，最大 100。' },
      },
    },
    output: OUTPUT_SCHEMA,
    async execute(args = {}) {
      try {
        const target = await resolveEffectiveTarget(ctx, config, {
          siteUrl: args.site_url,
          providerId: args.provider_id,
        })
        const data = await fetchTokenLogs(target, config.requestTimeoutMs)
        let logs = data.logs
        if (args.model) {
          const kw = String(args.model).toLowerCase()
          logs = logs.filter((l) => l.modelName.toLowerCase().includes(kw))
        }
        const cap = Math.min(100, Math.max(1, Number(args.limit) || 20))
        const sliced = logs.slice(0, cap)
        const lines = [
          `站点: ${data.siteUrl} | Key: ${data.keySource} (${data.keyPreview}) | 最近 ${data.summary.count} 条总消耗 $${data.summary.totalCostUsd} | 平均首字延迟: ${data.summary.avgFrtMs ?? '-'}ms`,
          `模型分布: ${data.modelStats.slice(0, 8).map((m) => `${m.modelName}(${m.count}次/$${m.costUsd})`).join(', ')}`,
          ...sliced.map((l) => {
            const t = l.createdAt ? new Date(l.createdAt * 1000).toISOString().slice(5, 19).replace('T', ' ') : '-'
            return `- [${t}] ${l.modelName} [${l.group || '-'}] $${l.costUsd} | 入${l.promptTokens}(缓存${l.cacheTokens})/出${l.completionTokens} | ${l.useTimeSec}s (FRT ${l.frtMs ?? '-'}ms) | ${l.status}`
          }),
        ]
        return { ok: true, message: lines.join('\n') }
      } catch (err) {
        return { ok: false, message: `拉取日志失败: ${err?.message ?? err}` }
      }
    },
  })

  const d4 = ctx.tools.register({
    name: 'newapi_probe',
    description: '使用当前 API Key 对指定模型发起一次最小化实测请求 (max_tokens=1)，验证真实连通性、返回模型名与端到端延迟。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['model'],
      properties: {
        model: { type: 'string', description: '要实测的模型名称。' },
        site_url: { type: 'string', description: '可选，覆盖当前中转站 URL。' },
        provider_id: { type: 'string', description: '可选，指定复用 DSH 已配置的 Provider ID。' },
      },
    },
    output: OUTPUT_SCHEMA,
    async execute(args = {}) {
      try {
        const target = await resolveEffectiveTarget(ctx, config, {
          siteUrl: args.site_url,
          providerId: args.provider_id,
        })
        const res = await probeModel(target, String(args.model || '').trim(), config.requestTimeoutMs)
        if (res.ok) {
          return {
            ok: true,
            message: `✓ ${res.requestedModel} 实测连通 | HTTP ${res.status} | 延迟 ${res.latencyMs}ms | 返回模型: ${res.returnedModel}`,
          }
        }
        return {
          ok: false,
          message: `✗ ${res.requestedModel} 实测失败 | HTTP ${res.status} | 延迟 ${res.latencyMs}ms | 错误: ${res.error}`,
        }
      } catch (err) {
        return { ok: false, message: `实测异常: ${err?.message ?? err}` }
      }
    },
  })

  const d5 = ctx.tools.register({
    name: 'newapi_station_info',
    description: '获取 new-api 站点公开信息（公告、系统版本、服务监控 Uptime、实时 RPM/TPM、用户消耗排行）及已登录账号的个人概况。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        site_url: { type: 'string', description: '可选，覆盖当前中转站 URL。' },
      },
    },
    output: OUTPUT_SCHEMA,
    async execute(args = {}) {
      try {
        const target = await resolveEffectiveTarget(ctx, config, { siteUrl: args.site_url })
        const info = await fetchSitePublicInfo(target, config.requestTimeoutMs)
        const lines = [
          `站点: ${info.systemName} (${info.siteUrl}) | 版本: ${info.version || '-'}`,
          info.traffic ? `全站实时负载: ${info.traffic.rpm} RPM | ${info.traffic.tpm} TPM` : '全站实时负载: -',
          `Uptime 监控项: ${info.uptime.length} | 公告数: ${info.announcements.length}`,
        ]
        if (info.announcements.length > 0) {
          lines.push('最新公告:', ...info.announcements.slice(0, 3).map((a) => `- [${a.type}] ${String(a.content || '').replace(/\s+/g, ' ').slice(0, 120)}`))
        }
        if (target.accessToken || target.cookie) {
          try {
            const prof = await fetchUserProfile(target, config.requestTimeoutMs)
            const u = prof.user || {}
            lines.push(`已登录账号: ${u.username} | 分组: ${u.group} | 剩余额度: $${(Number(u.quota || 0) / info.quotaPerUnit).toFixed(4)} | 请求数: ${u.request_count || 0}`)
          } catch {}
        }
        return { ok: true, message: lines.join('\n') }
      } catch (err) {
        return { ok: false, message: `获取站点信息失败: ${err?.message ?? err}` }
      }
    },
  })

  const d6 = ctx.tools.register({
    name: 'newapi_tokens',
    description: '列出当前已登录账号在 new-api 站点上的所有 API 令牌（名称、分组、已用/剩余额度、模型限制等）。需要已在插件登录或配置 Access Token。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        site_url: { type: 'string', description: '可选，覆盖当前中转站 URL。' },
        keyword: { type: 'string', description: '可选，按令牌名称关键字过滤。' },
      },
    },
    output: OUTPUT_SCHEMA,
    async execute(args = {}) {
      try {
        const target = await resolveEffectiveTarget(ctx, config, { siteUrl: args.site_url })
        const res = await fetchUserTokens(target, { keyword: args.keyword || '', size: 50 }, config.requestTimeoutMs)
        const items = res.page?.items || []
        const lines = [
          `站点: ${target.siteUrl} | 共 ${res.page?.total ?? items.length} 个令牌`,
          ...items.map((t) => `- #${t.id} ${t.name} | 分组:${t.group || 'default'} | ${t.unlimited_quota ? '无限额度' : `剩余 $${(Number(t.remain_quota || 0) / 500000).toFixed(4)}`} | 已用 $${(Number(t.used_quota || 0) / 500000).toFixed(4)} | 状态:${t.status === 1 ? '启用' : '禁用'}`),
        ]
        return { ok: true, message: lines.join('\n') }
      } catch (err) {
        return { ok: false, message: `获取令牌列表失败: ${err?.message ?? err}` }
      }
    },
  })

  const d7 = ctx.tools.register({
    name: 'newapi_recommend_model',
    description: '结合 11 路官方国际大模型榜单与目录 (LiveBench 2.0 / LMArena Elo / UC Berkeley BFCL / SWE-bench Verified / LiveCodeBench / BigCodeBench / Aider Polyglot / AlpacaEval 2.0 / EvalPlus / EQ-Bench 4 / OpenRouter) 与当前中转站实时价格、24h 可用性及当前 Key 权限，按任务难度推荐性价比最高的 Driver 模型。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        difficulty: {
          type: 'string',
          enum: ['light', 'medium', 'heavy', 'extreme'],
          description: '任务难度：light(轻量高频)、medium(日常开发/工具调用)、heavy(复杂工程/长程Driver)、extreme(极限攻坚优先最强)。',
        },
        site_url: { type: 'string', description: '可选，覆盖当前中转站 URL。' },
        max_input_usd: { type: 'number', description: '可选，输入单价上限 ($/1M tokens)。' },
        min_success_rate: { type: 'number', description: '可选，最低 24h 成功率 (0-100，默认 80)。' },
        only_allowed: { type: 'boolean', description: '是否仅推荐当前 Key 有权限的模型（默认 true）。' },
        refresh_benchmarks: { type: 'boolean', description: '是否强制刷新国际榜单缓存（默认 false，12h 缓存）。' },
        limit: { type: 'integer', description: '返回推荐条数，默认 10。' },
      },
    },
    output: OUTPUT_SCHEMA,
    async execute(args = {}) {
      try {
        const target = await resolveEffectiveTarget(ctx, config, { siteUrl: args.site_url })
        const res = await recommendDriverModels(target, config, {
          difficulty: args.difficulty || 'medium',
          onlyAllowed: args.only_allowed !== false,
          minSuccessRate: args.min_success_rate ?? 80,
          maxInputUsd: args.max_input_usd ?? null,
          refreshBenchmarks: Boolean(args.refresh_benchmarks),
          limit: Number(args.limit) || 10,
        })
        const s = res.benchmarkStats || {}
        const header = [
          `站点: ${res.siteUrl} | 难度: ${res.difficultyLabel} | 候选: ${res.totalCandidates} | 榜单缓存: ${res.benchmarksFromCache ? '命中' : '实时拉取'} (LiveBench:${s.liveBenchKeys || 0} LMArena:${s.lmArenaKeys || 0} BFCL:${s.bfclKeys || 0} SWE:${s.sweBenchKeys || 0} LCB:${s.liveCodeBenchKeys || 0} BigCode:${s.bigCodeBenchKeys || 0} Aider:${s.aiderKeys || 0} Alpaca:${s.alpacaEvalKeys || 0} Eval+:${s.evalPlusKeys || 0} EQ:${s.eqBenchKeys || 0})`,
        ]
        const rows = res.recommendations.map((r, idx) => {
          const b = r.benchmarks || {}
          const bmParts = []
          if (b.liveBenchOverall != null) bmParts.push(`LiveBench:${b.liveBenchOverall}`)
          if (b.lmArenaElo != null) bmParts.push(`Arena:${b.lmArenaElo}`)
          if (b.bfclAcc != null) bmParts.push(`BFCL:${b.bfclAcc}%`)
          if (b.sweVerified != null) bmParts.push(`SWE:${b.sweVerified}%`)
          if (b.liveCodePass1 != null) bmParts.push(`LCB:${b.liveCodePass1}%`)
          if (b.bigCodeScore != null) bmParts.push(`BigCode:${b.bigCodeScore}%`)
          if (b.aiderPolyglot != null) bmParts.push(`Aider:${b.aiderPolyglot}%`)
          if (b.alpacaEval != null) bmParts.push(`Alpaca:${b.alpacaEval}%`)
          if (b.evalPlus != null) bmParts.push(`Eval+:${b.evalPlus}%`)
          if (b.eqBenchElo != null) bmParts.push(`EQ:${b.eqBenchElo}`)
          const bmStr = bmParts.length > 0 ? bmParts.join(' · ') : '启发式评估'
          return `${idx + 1}. ${r.modelName} [综合${r.totalScore}] | 能力:${r.capScore} 成本:${r.costScore} 可用:${r.successRate ?? '-'}% | 最优分组 ${r.bestGroup}: 入$${r.inputPer1MUsd}/出$${r.outputPer1MUsd} /1M | ${bmStr}`
        })
        return { ok: true, message: [...header, ...rows].join('\n') }
      } catch (err) {
        return { ok: false, message: `推荐计算失败: ${err?.message ?? err}` }
      }
    },
  })

  const d8 = ctx.tools.register({
    name: 'newapi_verify_model',
    description: '对中转站指定模型执行身份与校验值检测：核验返回模型名、system_fingerprint、temperature=0确定性输出校验和(SHA-256)、Tool Calling 原生支持度以及调用日志中的实际 returned_model，用于识别别名替换或混流。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['model'],
      properties: {
        model: { type: 'string', description: '待检测的模型名称。' },
        rounds: { type: 'integer', description: '确定性校验轮数 (1-3)，默认 2。' },
        site_url: { type: 'string', description: '可选，覆盖当前中转站 URL。' },
        provider_id: { type: 'string', description: '可选，指定复用 DSH 已配置的 Provider ID。' },
      },
    },
    output: OUTPUT_SCHEMA,
    async execute(args = {}) {
      try {
        const target = await resolveEffectiveTarget(ctx, config, {
          siteUrl: args.site_url,
          providerId: args.provider_id,
        })
        const v = await verifyModelIdentity(target, String(args.model || '').trim(), {
          rounds: Number(args.rounds) || 2,
          timeoutMs: config.requestTimeoutMs,
        })
        const lines = [
          `模型: ${v.requestedModel} | 综合身份摘要: ${v.identityDigest}`,
          `返回模型名: ${v.returnedModels.join(', ') || '-'} (匹配: ${v.modelAliasMatch ? '是' : '否'})`,
          `System Fingerprint: ${v.fingerprints.join(', ') || '(站点未返回)'}`,
          `确定性校验和一致: ${v.deterministicChecksumMatch ? '是' : '否'} | 严格指令遵循: ${v.exactInstructionMatch ? '是' : '否'}`,
          `Tool Calling 支持: ${v.toolSupport.supported === true ? '✓ 支持' : (v.toolSupport.supported === false ? '✗ 异常/不支持' : '未测')} (${v.toolSupport.detail})`,
          ...(v.logAudit ? [`日志反查: 分组 ${v.logAudit.group || '-'} | returned_model=${v.logAudit.returnedModelInLog || '-'} | FRT ${v.logAudit.frtMs ?? '-'}ms`] : []),
          ...v.runs.map((r) => `  第${r.round}轮: HTTP ${r.status} | ${r.latencyMs}ms | sha=${r.outputChecksum} | model=${r.returnedModel || '-'} | fp=${r.systemFingerprint || '-'}`),
          ...(v.warnings.length > 0 ? [`告警: ${v.warnings.join('; ')}`] : ['结论: 未发现别名替换或混流异常']),
        ]
        return { ok: v.ok, message: lines.join('\n') }
      } catch (err) {
        return { ok: false, message: `身份校验失败: ${err?.message ?? err}` }
      }
    },
  })

  const d9 = ctx.tools.register({
    name: 'newapi_sync_dsh_models',
    description: '将 new-api 中转站的模型与元数据（自动结合 models.dev、OpenRouter 与家族参数补全 contextWindow/maxTokens/视觉输入/reasoningEfforts）自动化同步到 DSH 的 @deepseek-ai/dsh-llm-pi-ai 配置中，并安全写入凭证到 ~/.dsh/.credentials.yaml（热生效）。支持 dry_run=true 先预览 Diff。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        site_url: { type: 'string', description: '可选，目标中转站 URL。' },
        provider_id: { type: 'string', description: '可选，写入到 DSH llm-pi-ai.providers 的路由名（默认自动匹配或按域名生成）。' },
        api: {
          type: 'string',
          enum: ['openai-completions', 'openai-responses', 'anthropic-messages', 'google-generative-ai'],
          description: '可选，协议类型，默认沿用已有配置或 openai-completions。',
        },
        base_url: { type: 'string', description: '可选，覆盖写入的 baseURL。' },
        api_key_env: { type: 'string', description: '可选，DSH 凭证变量名（如 S3AI_AUTO_API_KEY）。' },
        selection_mode: {
          type: 'string',
          enum: ['recommended', 'allowed', 'explicit'],
          description: '选模模式：recommended(按难度榜单推荐)、allowed(当前 Key 可用对话模型)、explicit(显式指定 models 列表)。默认 recommended。',
        },
        difficulty: {
          type: 'string',
          enum: ['light', 'medium', 'heavy', 'extreme'],
          description: '当 selection_mode=recommended 时的任务难度（默认 medium）。',
        },
        models: {
          type: 'array',
          items: { type: 'string' },
          description: '当 selection_mode=explicit 时，指定要同步的模型 ID 列表。',
        },
        group: { type: 'string', description: '可选，仅同步指定分组内可用的模型。' },
        mode: {
          type: 'string',
          enum: ['merge', 'replace'],
          description: '写入模式：merge(增量合并，保留现有未选模型) 或 replace(全量覆盖)。默认 merge。',
        },
        overwrite_existing: { type: 'boolean', description: '是否用目录元数据覆盖已有模型的参数（默认 false，仅补全缺失字段）。' },
        limit: { type: 'integer', description: '最多同步多少个模型（默认 12）。' },
        dry_run: { type: 'boolean', description: 'true 时仅返回变更预览 Diff，不写入 DSH 配置（默认 false）。' },
        set_default_model: { type: 'string', description: '可选，同步完成后顺便把指定模型设为 DSH 默认模型。' },
      },
    },
    output: OUTPUT_SCHEMA,
    async execute(args = {}) {
      try {
        const target = await resolveEffectiveTarget(ctx, config, {
          siteUrl: args.site_url,
          providerId: args.provider_id,
        })
        const opts = {
          providerId: args.provider_id,
          api: args.api,
          baseURL: args.base_url,
          apiKeyEnv: args.api_key_env,
          selectionMode: args.selection_mode || (Array.isArray(args.models) && args.models.length > 0 ? 'explicit' : 'recommended'),
          difficulty: args.difficulty || 'medium',
          models: args.models,
          group: args.group,
          mode: args.mode || 'merge',
          overwriteExisting: Boolean(args.overwrite_existing),
          limit: args.limit ?? 12,
          setDefaultModel: args.set_default_model || false,
        }
        if (args.dry_run) {
          const p = await previewDshSync(ctx, config, target, opts)
          const lines = [
            `[预览] Provider: ${p.providerId} (${p.isNewProvider ? '新建路由' : '更新已有路由'}) | 协议: ${p.api} | baseURL: ${p.baseURL}`,
            `凭证变量: ${p.apiKeyEnv} (动作: ${p.credentialAction}) | 模式: ${p.mode} | 同步后总模型数: ${p.totalResultModels}`,
            `新增 (${p.addedModels.length}): ${p.addedModels.map((m) => `${m.id}[${m.metaSource}]`).join(', ') || '无'}`,
            `更新 (${p.updatedModels.length}): ${p.updatedModels.map((m) => m.id).join(', ') || '无'}`,
            `保留 (${p.keptModels.length}) | 移除 (${p.removedModels.length}): ${p.removedModels.map((m) => m.id).join(', ') || '无'}`,
          ]
          return { ok: true, message: lines.join('\n') }
        }
        const r = await applyDshSync(ctx, config, target, opts)
        const lines = [
          `✓ 已热写入 DSH Provider "${r.providerId}" | 凭证 ${r.apiKeyEnv}${r.credentialWritten ? ' (已写入 .credentials.yaml)' : ''}`,
          `新增 ${r.addedCount} 个 · 更新 ${r.updatedCount} 个 · 保留 ${r.keptCount} 个 · 移除 ${r.removedCount} 个 | 当前共 ${r.totalResultModels} 个模型`,
          ...(r.defaultModelUpdated ? [`默认模型已切换为: ${r.defaultModelUpdated.defaultModel.provider}/${r.defaultModelUpdated.defaultModel.model} (${r.defaultModelUpdated.defaultModel.reasoningEffort || 'default'})`] : []),
        ]
        return { ok: true, message: lines.join('\n') }
      } catch (err) {
        return { ok: false, message: `DSH 模型同步失败: ${err?.message ?? err}` }
      }
    },
  })

  const d10 = ctx.tools.register({
    name: 'newapi_set_dsh_default_model',
    description: '将指定模型设为 DSH 新会话默认模型（热生效）；若该模型尚未写入 llm-pi-ai，可自动从当前中转站补全元数据并写入。也支持查询当前 DSH 默认模型及已配置 Provider 概况。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        action: {
          type: 'string',
          enum: ['status', 'set'],
          description: 'status=查看当前 DSH 默认模型与已配置 Provider；set=设置默认模型（默认 set）。',
        },
        model: { type: 'string', description: 'action=set 时必填，要设为默认的模型 ID。' },
        provider_id: { type: 'string', description: '可选，DSH 中的 Provider 路由 ID（默认自动匹配当前站点）。' },
        reasoning_effort: { type: 'string', description: '可选，默认思考强度（如 low / medium / high / xhigh / max）。' },
        auto_sync_if_missing: { type: 'boolean', description: '模型尚不在 llm-pi-ai 列表中时是否自动同步补全（默认 true）。' },
        set_title_model: { type: 'boolean', description: '是否同时设为会话标题生成模型（默认 false）。' },
        set_commit_model: { type: 'boolean', description: '是否同时设为 Git Commit 生成模型（默认 false）。' },
        site_url: { type: 'string', description: '可选，目标中转站 URL。' },
      },
    },
    output: OUTPUT_SCHEMA,
    async execute(args = {}) {
      try {
        if (args.action === 'status') {
          const st = await getDshSyncState(ctx)
          if (!st.available) return { ok: false, message: st.reason }
          const lines = [
            st.defaultModel
              ? `当前默认模型: ${st.defaultModel.provider}/${st.defaultModel.model} (effort: ${st.defaultModel.reasoningEffort || 'default'})`
              : '当前默认模型: 未配置',
            `已配置 Provider (${st.providers.length}):`,
            ...st.providers.map((p) => `- ${p.id} | ${p.api} | ${p.baseURL} | 模型数:${p.modelCount} | 凭证:${p.apiKeyEnv || '-'}(${p.credentialConfigured ? '已配置' : '未配置'})`),
          ]
          return { ok: true, message: lines.join('\n') }
        }
        const target = await resolveEffectiveTarget(ctx, config, {
          siteUrl: args.site_url,
          providerId: args.provider_id,
        })
        const res = await setDshDefaultModel(ctx, config, target, {
          providerId: args.provider_id,
          model: args.model,
          reasoningEffort: args.reasoning_effort,
          autoSyncIfMissing: args.auto_sync_if_missing !== false,
          setTitleModel: Boolean(args.set_title_model),
          setCommitModel: Boolean(args.set_commit_model),
        })
        const lines = [
          `✓ DSH 默认模型已热切换为: ${res.defaultModel.provider}/${res.defaultModel.model}${res.defaultModel.reasoningEffort ? ` (reasoningEffort: ${res.defaultModel.reasoningEffort})` : ''}`,
          ...(res.syncedProvider ? [`(已自动同步缺失模型并补全元数据，当前该 Provider 共 ${res.syncedProvider.totalResultModels} 个模型)`] : []),
          ...(res.auxiliaryUpdated.length > 0 ? [`已同步更新辅助插件: ${res.auxiliaryUpdated.join(', ')}`] : []),
        ]
        return { ok: true, message: lines.join('\n') }
      } catch (err) {
        return { ok: false, message: `设置默认模型失败: ${err?.message ?? err}` }
      }
    },
  })

  return () => {
    d1?.()
    d2?.()
    d3?.()
    d4?.()
    d5?.()
    d6?.()
    d7?.()
    d8?.()
    d9?.()
    d10?.()
  }
}
