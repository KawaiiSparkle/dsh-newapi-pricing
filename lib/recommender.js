import { loadBenchmarks, matchModelBenchmark } from './benchmarks.js'
import { fetchAggregatedPricing } from './newapi.js'

const DIFFICULTY_PROFILES = {
  light: {
    label: '轻量任务 (总结/翻译/简单问答/高频批处理)',
    wCap: 0.25,
    wCost: 0.50,
    wPerf: 0.25,
    minCapScore: 0,
  },
  medium: {
    label: '中等任务 (日常编码/多轮工具调用/常规开发)',
    wCap: 0.45,
    wCost: 0.30,
    wPerf: 0.25,
    minCapScore: 30,
  },
  heavy: {
    label: '高难度任务 (复杂工程/疑难排错/长程 Agent Driver)',
    wCap: 0.65,
    wCost: 0.15,
    wPerf: 0.20,
    minCapScore: 55,
  },
  extreme: {
    label: '极限攻坚 (优先最强能力与推理，成本次之)',
    wCap: 0.80,
    wCost: 0.05,
    wPerf: 0.15,
    minCapScore: 68,
  },
}

function normalizeEloTo100(elo, minElo = 1000, maxElo = 1550) {
  if (!Number.isFinite(elo)) return null
  const pct = ((elo - minElo) / (maxElo - minElo)) * 100
  return Math.max(20, Math.min(99, pct))
}

function estimateCapabilityScore(model, bm, difficulty) {
  const weighted = []
  const add = (score, weight) => {
    if (score != null && Number.isFinite(score)) weighted.push([score, weight])
  }

  // LiveBench 2.0 (7 dimensions, contamination-free)
  if (bm.liveBench) {
    const lbScore = difficulty === 'heavy' || difficulty === 'extreme'
      ? ((bm.liveBench.longAgentic ?? bm.liveBench.overall) * 0.4
          + (bm.liveBench.coding ?? bm.liveBench.overall) * 0.3
          + (bm.liveBench.reasoning ?? bm.liveBench.overall) * 0.3)
      : bm.liveBench.overall
    add(lbScore, 2.2)
  }
  // LMArena Elo (human preference)
  if (bm.lmArena?.rating != null) {
    add(normalizeEloTo100(bm.lmArena.rating, 1050, 1540), 1.6)
  }
  // UC Berkeley BFCL (function calling / tool use — critical for Agent Driver)
  if (bm.bfcl?.overallAcc != null) {
    add(bm.bfcl.overallAcc, difficulty === 'light' ? 0.8 : 1.7)
  }
  // SWE-bench Verified (real software engineering)
  if (bm.swe?.resolved != null) {
    add(bm.swe.resolved, difficulty === 'heavy' || difficulty === 'extreme' ? 1.8 : 1.1)
  }
  // LiveCodeBench (competitive coding)
  if (bm.liveCode?.pass1 != null) {
    add(bm.liveCode.pass1, 1.3)
  }
  // BigCodeBench (complex programming)
  if (bm.bigCode?.score != null) {
    add(bm.bigCode.score * 1.15, 1.0)
  }
  // Aider Polyglot
  if (bm.aider?.passRate2 != null) {
    add(bm.aider.passRate2, 1.2)
  }
  // AlpacaEval 2.0 LC win rate
  if (bm.alpaca?.lcWinRate != null) {
    add(bm.alpaca.lcWinRate, 0.8)
  }
  // EvalPlus HumanEval+
  if (bm.evalPlus?.humanevalPlus != null) {
    add(bm.evalPlus.humanevalPlus * 0.85, 0.7)
  }
  // EQ-Bench 4
  if (bm.eqBench?.elo != null) {
    add(normalizeEloTo100(bm.eqBench.elo, 950, 1400), 0.7)
  }

  let cap
  if (weighted.length > 0) {
    const num = weighted.reduce((s, [v, w]) => s + v * w, 0)
    const den = weighted.reduce((s, [, w]) => s + w, 0)
    cap = num / den
  } else {
    const name = model.modelName.toLowerCase()
    if (/fable|opus|gpt-6\.2|gpt-6\.1|gpt-6|gpt-5\.6|o3|carbon|argon|neon|pro|ultra|max|4\.7|sonnet-5/.test(name)) cap = 74
    else if (/sonnet|deepseek-v4|deepseek-r|glm-5|kimi-k3|gemini-4|grok-4|qwen4|hydrogen/.test(name)) cap = 64
    else if (/flash|mini|haiku|nano|lite|bolt|30b|e4b/.test(name)) cap = 44
    else cap = 48
  }

  const tags = (model.tags || []).map((t) => t.toLowerCase())
  if (tags.includes('reasoning') || bm.openRouter?.supportsReasoning) cap = Math.min(100, cap + 3)
  if (tags.includes('tools') || bm.openRouter?.supportsTools) cap = Math.min(100, cap + 2)
  return {
    capScore: Number(cap.toFixed(1)),
    matchedSources: weighted.length,
  }
}

function cheapestGroupPrice(model) {
  const entries = Object.values(model.groupPrices || {})
  if (entries.length === 0) return model.price
  let best = entries[0]
  let bestVal = best.quotaType === 'per_call' ? (best.perCallUsd ?? 1e9) : (best.inputPer1MUsd ?? 1e9)
  for (const p of entries) {
    const v = p.quotaType === 'per_call' ? (p.perCallUsd ?? 1e9) : (p.inputPer1MUsd ?? 1e9)
    if (v < bestVal) {
      best = p
      bestVal = v
    }
  }
  return best
}

export async function recommendDriverModels(target, config, options = {}) {
  const difficulty = DIFFICULTY_PROFILES[options.difficulty] ? options.difficulty : 'medium'
  const profile = DIFFICULTY_PROFILES[difficulty]
  const onlyAllowed = options.onlyAllowed !== false
  const minSuccessRate = Number(options.minSuccessRate ?? 80)
  const maxInputUsd = options.maxInputUsd != null && options.maxInputUsd !== '' ? Number(options.maxInputUsd) : null
  const limit = Math.min(50, Math.max(1, Number(options.limit) || 15))

  const [overview, benchmarks] = await Promise.all([
    fetchAggregatedPricing(target, { includeBalance: true }, config.requestTimeoutMs),
    loadBenchmarks(config.dataDir, {
      forceRefresh: Boolean(options.refreshBenchmarks),
      timeoutMs: config.requestTimeoutMs,
    }),
  ])

  const candidates = []
  for (const m of overview.models) {
    if (onlyAllowed && overview.keyModelsLoaded && m.keyAllowed !== true) continue
    const eps = m.supportedEndpoints || []
    if (eps.length > 0 && !eps.some((e) => /openai|anthropic|gemini|chat|responses/i.test(e))) continue
    if (/image|tts|asr|diarize|embedding|bge-|whisper|dall-e|banana|lyria|veo|sora|seedream/i.test(m.modelName)) continue

    const bestPrice = cheapestGroupPrice(m)
    if (bestPrice?.quotaType === 'per_call') continue
    const inputUsd = bestPrice?.inputPer1MUsd ?? 0
    const outputUsd = bestPrice?.outputPer1MUsd ?? 0
    if (maxInputUsd !== null && inputUsd > maxInputUsd) continue

    const successRate = m.perf?.successRate ?? null
    if (successRate !== null && successRate < minSuccessRate) continue

    const bm = matchModelBenchmark(m.modelName, benchmarks)
    const { capScore, matchedSources } = estimateCapabilityScore(m, bm, difficulty)
    if (capScore < profile.minCapScore) continue

    const blended1M = inputUsd + outputUsd * 0.25
    const costScore = Math.max(0, Math.min(100, 100 / (1 + blended1M * 0.65)))
    const perfScore = successRate !== null
      ? Math.min(100, successRate * 0.8 + Math.min(20, (m.perf?.avgTps || 0) / 5))
      : 72

    const totalScore = Number((
      capScore * profile.wCap
      + costScore * profile.wCost
      + perfScore * profile.wPerf
    ).toFixed(2))

    candidates.push({
      modelName: m.modelName,
      vendorName: m.vendorName,
      keyAllowed: m.keyAllowed,
      totalScore,
      capScore,
      matchedSources,
      costScore: Number(costScore.toFixed(1)),
      perfScore: Number(perfScore.toFixed(1)),
      bestGroup: bestPrice?.group || 'default',
      inputPer1MUsd: inputUsd,
      outputPer1MUsd: outputUsd,
      cacheReadPer1MUsd: bestPrice?.cacheReadPer1MUsd ?? null,
      successRate,
      avgLatencyMs: m.perf?.avgLatencyMs ?? null,
      avgTps: m.perf?.avgTps ?? null,
      usageShare: m.usage?.share ?? null,
      requestsRank: m.usage?.requestsRank ?? null,
      benchmarks: {
        liveBenchOverall: bm.liveBench?.overall ?? null,
        liveBenchAgentic: bm.liveBench?.longAgentic ?? null,
        liveBenchCoding: bm.liveBench?.coding ?? null,
        lmArenaElo: bm.lmArena?.rating ?? null,
        bfclAcc: bm.bfcl?.overallAcc ?? null,
        sweVerified: bm.swe?.resolved ?? null,
        liveCodePass1: bm.liveCode?.pass1 ?? null,
        bigCodeScore: bm.bigCode?.score ?? null,
        aiderPolyglot: bm.aider?.passRate2 ?? null,
        alpacaEval: bm.alpaca?.lcWinRate ?? null,
        evalPlus: bm.evalPlus?.humanevalPlus ?? null,
        eqBenchElo: bm.eqBench?.elo ?? null,
        contextLength: bm.openRouter?.contextLength ?? null,
        supportsTools: bm.openRouter?.supportsTools ?? null,
        supportsReasoning: bm.openRouter?.supportsReasoning ?? null,
      },
    })
  }

  candidates.sort((a, b) => b.totalScore - a.totalScore)

  return {
    siteUrl: overview.siteUrl,
    difficulty,
    difficultyLabel: profile.label,
    onlyAllowed: Boolean(onlyAllowed && overview.keyModelsLoaded),
    keyModelsLoaded: overview.keyModelsLoaded,
    benchmarksFetchedAt: benchmarks.fetchedAt,
    benchmarksFromCache: benchmarks.fromCache,
    benchmarkStats: benchmarks.stats,
    benchmarkErrors: benchmarks.errors || [],
    totalCandidates: candidates.length,
    recommendations: candidates.slice(0, limit),
  }
}
