import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const CACHE_TTL_MS = 12 * 60 * 60 * 1000 // 12 hours

const SOURCES = {
  liveBenchHome: 'https://livebench.ai/',
  liveBenchFallbackCsv: 'https://livebench.ai/data/20261106/table.csv',
  lmArenaText: 'https://lmarena.ai/leaderboard/text',
  lmArenaWebDev: 'https://lmarena.ai/leaderboard/webdev',
  bfcl: 'https://gorilla.cs.berkeley.edu/data_overall.csv',
  sweBench: 'https://raw.githubusercontent.com/SWE-bench/swe-bench.github.io/master/data/leaderboards.json',
  liveCodeBench: 'https://livecodebench.github.io/performances_generation.json',
  bigCodeBench: 'https://bigcode-bench.github.io/results.json',
  aiderPolyglot: 'https://raw.githubusercontent.com/Aider-AI/aider/main/aider/website/_data/polyglot_leaderboard.yml',
  alpacaEval: 'https://raw.githubusercontent.com/tatsu-lab/alpaca_eval/main/src/alpaca_eval/leaderboards/data_AlpacaEval_2/weighted_alpaca_eval_gpt4_turbo_leaderboard.csv',
  evalPlus: 'https://evalplus.github.io/results.json',
  eqBench4: 'https://eqbench.com/eqbench4/eqbench4_data.js',
  openRouter: 'https://openrouter.ai/api/v1/models',
}

export function normalizeModelKey(raw) {
  let s = String(raw || '').trim().toLowerCase()
  if (!s) return ''
  s = s.replace(/^(official|ali|go|selfdeploy|z-ai|openai|anthropic|google|deepseek-ai|moonshotai|minimaxai|stepfun-ai|nvidia|qwen|meta|x-ai|poolside)\//, '')
  s = s.replace(/s*((fc|prompt|high|medium|low|med|xhigh|max|minimal|none))s*/gi, '')
  s = s.replace(/-(202[4-9]d{4}|d{4})$/, '')
  s = s.replace(/:free$/, '')
  s = s.replace(/[_s]+/g, '-').replace(/[^a-z0-9.-]/g, '')
  s = s.replace(/-+/g, '-').replace(/^-|-$/g, '')
  return s
}

function modelMatchKeys(raw) {
  const base = normalizeModelKey(raw)
  if (!base) return []
  const keys = new Set([base])
  const stripped = base.replace(/-(c|fast|preview|abliterated|instruct|chat|thinking|reasoning|high|medium|low|xhigh|max|minimal)$/g, '')
  if (stripped && stripped !== base) keys.add(stripped)
  const stripped2 = stripped.replace(/-(c|fast|preview|abliterated|instruct|chat|thinking|reasoning|high|medium|low|xhigh|max|minimal)$/g, '')
  if (stripped2) keys.add(stripped2)

  // claude-4-5-opus <-> claude-opus-4-5
  for (const k of [...keys]) {
    const m1 = k.match(/^claude-(d+(?:[-.]d+)?)-(opus|sonnet|haiku|fable)(.*)$/)
    if (m1) keys.add(`claude-${m1[2]}-${m1[1]}${m1[3]}`)
    const m2 = k.match(/^claude-(opus|sonnet|haiku|fable)-(d+(?:[-.]d+)?)(.*)$/)
    if (m2) keys.add(`claude-${m2[2]}-${m2[1]}${m2[3]}`)
    // Also strip minor dot vs dash differences: 4.5 <-> 4-5
    keys.add(k.replace(/(d).(d)/g, '$1-$2'))
    keys.add(k.replace(/(d)-(d)/g, '$1.$2'))
  }
  return [...keys].filter(Boolean)
}

async function fetchText(url, timeoutMs = 15000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'user-agent': 'dsh-newapi-pricing/benchmark-sync' },
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.text()
  } finally {
    clearTimeout(timer)
  }
}

function splitCsvLine(line) {
  const cols = []
  let cur = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === ',' && !inQuotes) {
      cols.push(cur)
      cur = ''
    } else {
      cur += ch
    }
  }
  cols.push(cur)
  return cols
}

async function fetchLatestLiveBenchCsv(timeoutMs) {
  try {
    const html = await fetchText(SOURCES.liveBenchHome, timeoutMs)
    const jsMatch = html.match(/src="(\.\/static\/js\/main\.[a-z0-9]+\.js)"/)
    if (jsMatch) {
      const jsUrl = new URL(jsMatch[1], SOURCES.liveBenchHome).toString()
      const jsText = await fetchText(jsUrl, timeoutMs)
      const ytMatch = jsText.match(/Yt=\[([^\]]+)\]/)
      if (ytMatch) {
        const dates = [...ytMatch[1].matchAll(/"(20\d{6})"/g)].map((m) => m[1]).sort()
        const latest = dates.pop()
        if (latest) {
          return await fetchText(`https://livebench.ai/data/${latest}/table.csv`, timeoutMs)
        }
      }
    }
  } catch {}
  return await fetchText(SOURCES.liveBenchFallbackCsv, timeoutMs)
}

function parseLiveBenchCsv(csvText) {
  const lines = String(csvText || '').trim().split(/\r?\n/).filter(Boolean)
  if (lines.length < 2) return {}
  const headers = splitCsvLine(lines[0]).map((h) => h.trim())
  const byModel = new Map()
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i])
    const model = String(cols[0] || '').trim()
    if (!model) continue
    const metrics = {}
    let sum = 0
    let count = 0
    for (let c = 1; c < headers.length; c++) {
      const val = Number(cols[c])
      if (Number.isFinite(val)) {
        metrics[headers[c]] = val
        sum += val
        count += 1
      }
    }
    if (count === 0) continue
    const entry = {
      model,
      overall: Number((sum / count).toFixed(1)),
      longAgentic: metrics.long_agentic ?? null,
      reasoning: metrics.reasoning ?? null,
      coding: metrics.coding ?? null,
      browser: metrics.browser ?? null,
      dataAnalysis: metrics.data_analysis ?? null,
      research: metrics.research ?? null,
      design: metrics.design ?? null,
    }
    for (const k of modelMatchKeys(model)) {
      const prev = byModel.get(k)
      if (!prev || entry.overall > prev.overall) byModel.set(k, entry)
    }
  }
  return Object.fromEntries(byModel)
}

function extractLmArenaEntries(html) {
  const unescaped = String(html || '').replace(/\\"/g, '"').replace(/\\\\/g, '\\')
  const marker = '"entries":[{"rank":1,'
  const pos = unescaped.indexOf(marker)
  if (pos === -1) return []
  const start = pos + '"entries":'.length
  let depth = 0
  let inStr = false
  let esc = false
  let end = start
  for (let i = start; i < unescaped.length; i++) {
    const ch = unescaped[i]
    if (esc) { esc = false; continue }
    if (ch === '\\') { esc = true; continue }
    if (ch === '"') { inStr = !inStr; continue }
    if (inStr) continue
    if (ch === '[') depth++
    else if (ch === ']') {
      depth--
      if (depth === 0) { end = i + 1; break }
    }
  }
  return JSON.parse(unescaped.slice(start, end))
}

function parseLmArena(html, minRating = 900) {
  const entries = extractLmArenaEntries(html)
  const byModel = new Map()
  for (const x of entries) {
    const rating = Number(x?.rating)
    if (!Number.isFinite(rating) || rating < minRating) continue
    const name = String(x?.modelDisplayName || x?.modelKey || '').trim()
    const rawKey = String(x?.modelKey || '').replace(/-[a-z0-9]{4}$/, '')
    const entry = {
      model: name,
      rating: Math.round(rating),
      rank: Number(x?.rank || 0),
      votes: Number(x?.votes || 0),
    }
    for (const candidate of [name, rawKey]) {
      for (const k of modelMatchKeys(candidate)) {
        const prev = byModel.get(k)
        if (!prev || entry.rating > prev.rating) byModel.set(k, entry)
      }
    }
  }
  return Object.fromEntries(byModel)
}

function parseBfclCsv(csvText) {
  const lines = String(csvText || '').trim().split(/\r?\n/).filter(Boolean)
  if (lines.length < 2) return {}
  const headers = splitCsvLine(lines[0]).map((h) => h.trim())
  const idxRank = headers.indexOf('Rank')
  const idxAcc = headers.indexOf('Overall Acc')
  const idxModel = headers.indexOf('Model')
  const idxMulti = headers.indexOf('Multi Turn Acc')
  const byModel = new Map()
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i])
    const model = String(cols[idxModel] || '').trim()
    const acc = Number(String(cols[idxAcc] || '').replace('%', ''))
    if (!model || !Number.isFinite(acc)) continue
    const multiTurn = Number(String(cols[idxMulti] || '').replace('%', ''))
    const entry = {
      model,
      rank: Number(cols[idxRank] || i),
      overallAcc: acc,
      multiTurnAcc: Number.isFinite(multiTurn) ? multiTurn : null,
    }
    for (const k of modelMatchKeys(model)) {
      const prev = byModel.get(k)
      if (!prev || entry.overallAcc > prev.overallAcc) byModel.set(k, entry)
    }
  }
  return Object.fromEntries(byModel)
}

function parseLiveCodeBench(jsonText) {
  const data = JSON.parse(jsonText)
  const perfs = Array.isArray(data?.performances) ? data.performances : []
  const sums = new Map()
  const counts = new Map()
  for (const p of perfs) {
    const m = p?.model
    const score = Number(p?.['pass@1'])
    if (!m || !Number.isFinite(score)) continue
    sums.set(m, (sums.get(m) || 0) + score)
    counts.set(m, (counts.get(m) || 0) + 1)
  }
  const byModel = new Map()
  for (const [m, total] of sums.entries()) {
    const avg = Number((total / (counts.get(m) || 1)).toFixed(1))
    const entry = { model: m, pass1: avg, questions: counts.get(m) || 0 }
    for (const k of modelMatchKeys(m)) {
      const prev = byModel.get(k)
      if (!prev || entry.pass1 > prev.pass1) byModel.set(k, entry)
    }
  }
  return Object.fromEntries(byModel)
}

function parseBigCodeBench(jsonText) {
  const data = JSON.parse(jsonText)
  const byModel = new Map()
  for (const [modelName, info] of Object.entries(data || {})) {
    const instruct = Number(info?.['pass@1']?.instruct)
    const complete = Number(info?.['pass@1']?.complete)
    const score = Number.isFinite(instruct) ? instruct : complete
    if (!Number.isFinite(score)) continue
    const entry = {
      model: modelName,
      instruct: Number.isFinite(instruct) ? instruct : null,
      complete: Number.isFinite(complete) ? complete : null,
      score,
    }
    for (const k of modelMatchKeys(modelName)) {
      const prev = byModel.get(k)
      if (!prev || entry.score > prev.score) byModel.set(k, entry)
    }
  }
  return Object.fromEntries(byModel)
}

function parseAlpacaEvalCsv(csvText) {
  const lines = String(csvText || '').trim().split(/\r?\n/).filter(Boolean)
  if (lines.length < 2) return {}
  const headers = splitCsvLine(lines[0]).map((h) => h.trim())
  const idxLc = headers.indexOf('length_controlled_winrate')
  const idxWin = headers.indexOf('win_rate')
  const byModel = new Map()
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i])
    const model = String(cols[0] || '').trim()
    if (!model || model === 'NullModel') continue
    const lc = Number(cols[idxLc])
    const wr = Number(cols[idxWin])
    const score = Number.isFinite(lc) ? lc : wr
    if (!Number.isFinite(score)) continue
    const entry = { model, lcWinRate: Number(score.toFixed(1)) }
    for (const k of modelMatchKeys(model)) {
      const prev = byModel.get(k)
      if (!prev || entry.lcWinRate > prev.lcWinRate) byModel.set(k, entry)
    }
  }
  return Object.fromEntries(byModel)
}

function parseEqBench4(jsText) {
  const m = String(jsText || '').match(/const\s+EQBENCH4_DATA\s*=\s*(\{[\s\S]+\})/)
  if (!m) return {}
  const d = JSON.parse(m[1].replace(/;\s*$/, ''))
  const rows = Array.isArray(d?.models) ? d.models : []
  const byModel = new Map()
  for (const row of rows) {
    const name = String(row?.model || row?.display || '').trim()
    const elo = Number(row?.elo)
    if (!name || !Number.isFinite(elo)) continue
    const entry = { model: name, elo: Math.round(elo) }
    for (const k of modelMatchKeys(name)) {
      const prev = byModel.get(k)
      if (!prev || entry.elo > prev.elo) byModel.set(k, entry)
    }
  }
  return Object.fromEntries(byModel)
}

function parseAiderPolyglotYaml(yamlText) {
  const entries = []
  const blocks = String(yamlText || '').split(/\n(?=\s*-\s+)/)
  for (const block of blocks) {
    const modelMatch = block.match(/\bmodel:\s*(.+)/)
    const pass2Match = block.match(/\bpass_rate_2:\s*([0-9.]+)/)
    const pass1Match = block.match(/\bpass_rate_1:\s*([0-9.]+)/)
    if (!modelMatch) continue
    const model = modelMatch[1].trim().replace(/^["']|["']$/g, '')
    const score = Number(pass2Match?.[1] ?? pass1Match?.[1] ?? NaN)
    if (!Number.isFinite(score)) continue
    entries.push({ model, passRate2: score })
  }
  const map = new Map()
  for (const item of entries) {
    for (const k of modelMatchKeys(item.model)) {
      const prev = map.get(k)
      if (!prev || item.passRate2 > prev.passRate2) map.set(k, item)
    }
  }
  return Object.fromEntries(map)
}

function parseSweBench(jsonText) {
  const data = JSON.parse(jsonText)
  const boards = Array.isArray(data?.leaderboards) ? data.leaderboards : []
  const verified = boards.find((b) => String(b?.name || '').toLowerCase() === 'verified') || boards[0]
  const results = Array.isArray(verified?.results) ? verified.results : []
  const byModel = new Map()
  for (const r of results) {
    const resolved = Number(r?.resolved)
    if (!Number.isFinite(resolved)) continue
    const tags = Array.isArray(r?.tags) ? r.tags : []
    const modelTags = tags.filter((t) => String(t).startsWith('Model:')).map((t) => String(t).slice(6).trim())
    const candidates = modelTags.length > 0 ? modelTags : [String(r?.name || '')]
    for (const m of candidates) {
      for (const k of modelMatchKeys(m)) {
        const prev = byModel.get(k)
        if (!prev || resolved > prev.resolved) {
          byModel.set(k, { model: m, resolved, agent: r?.name || '', date: r?.date || '' })
        }
      }
    }
  }
  return Object.fromEntries(byModel)
}

function parseEvalPlus(jsonText) {
  const data = JSON.parse(jsonText)
  const byModel = new Map()
  for (const [modelName, info] of Object.entries(data || {})) {
    const hePlus = Number(info?.['pass@1']?.['humaneval+'])
    const he = Number(info?.['pass@1']?.humaneval)
    const score = Number.isFinite(hePlus) ? hePlus : he
    if (!Number.isFinite(score)) continue
    for (const k of modelMatchKeys(modelName)) {
      const prev = byModel.get(k)
      if (!prev || score > prev.humanevalPlus) byModel.set(k, { model: modelName, humanevalPlus: score })
    }
  }
  return Object.fromEntries(byModel)
}

function parseOpenRouter(jsonText) {
  const data = JSON.parse(jsonText)
  const rows = Array.isArray(data?.data) ? data.data : []
  const byModel = new Map()
  for (const m of rows) {
    const id = String(m?.id || '')
    if (!id) continue
    const entry = {
      id,
      name: m?.name || id,
      contextLength: Number(m?.context_length || 0),
      supportsTools: Array.isArray(m?.supported_parameters) && m.supported_parameters.includes('tools'),
      supportsReasoning: Array.isArray(m?.supported_parameters) && (
        m.supported_parameters.includes('reasoning') || m.supported_parameters.includes('include_reasoning')
      ),
    }
    for (const k of modelMatchKeys(id)) {
      if (!byModel.has(k)) byModel.set(k, entry)
    }
  }
  return Object.fromEntries(byModel)
}

export async function loadBenchmarks(dataDir, { forceRefresh = false, timeoutMs = 15000 } = {}) {
  const cacheFile = join(dataDir, 'benchmarks-cache-v2.json')
  if (!forceRefresh && existsSync(cacheFile)) {
    try {
      const cached = JSON.parse(readFileSync(cacheFile, 'utf8'))
      if (cached && cached.fetchedAt && (Date.now() - Date.parse(cached.fetchedAt) < CACHE_TTL_MS)) {
        return { ...cached, fromCache: true }
      }
    } catch {}
  }

  const errors = []
  const tasks = [
    ['liveBench', () => fetchLatestLiveBenchCsv(timeoutMs), parseLiveBenchCsv],
    ['lmArenaText', () => fetchText(SOURCES.lmArenaText, timeoutMs), (t) => parseLmArena(t, 900)],
    ['bfcl', () => fetchText(SOURCES.bfcl, timeoutMs), parseBfclCsv],
    ['sweBench', () => fetchText(SOURCES.sweBench, timeoutMs), parseSweBench],
    ['liveCodeBench', () => fetchText(SOURCES.liveCodeBench, timeoutMs), parseLiveCodeBench],
    ['bigCodeBench', () => fetchText(SOURCES.bigCodeBench, timeoutMs), parseBigCodeBench],
    ['aiderPolyglot', () => fetchText(SOURCES.aiderPolyglot, timeoutMs), parseAiderPolyglotYaml],
    ['alpacaEval', () => fetchText(SOURCES.alpacaEval, timeoutMs), parseAlpacaEvalCsv],
    ['evalPlus', () => fetchText(SOURCES.evalPlus, timeoutMs), parseEvalPlus],
    ['eqBench4', () => fetchText(SOURCES.eqBench4, timeoutMs), parseEqBench4],
    ['openRouter', () => fetchText(SOURCES.openRouter, timeoutMs), parseOpenRouter],
  ]

  const settled = await Promise.allSettled(tasks.map(([, fetcher]) => fetcher()))
  const parsed = {}
  for (let i = 0; i < tasks.length; i++) {
    const [key, , parser] = tasks[i]
    const res = settled[i]
    if (res.status === 'fulfilled') {
      try {
        parsed[key] = parser(res.value)
      } catch (e) {
        parsed[key] = {}
        errors.push(`${key} 解析失败: ${e.message}`)
      }
    } else {
      parsed[key] = {}
      errors.push(`${key} 拉取失败: ${res.reason?.message || res.reason}`)
    }
  }

  const payload = {
    fetchedAt: new Date().toISOString(),
    stats: {
      liveBenchKeys: Object.keys(parsed.liveBench).length,
      lmArenaKeys: Object.keys(parsed.lmArenaText).length,
      bfclKeys: Object.keys(parsed.bfcl).length,
      sweBenchKeys: Object.keys(parsed.sweBench).length,
      liveCodeBenchKeys: Object.keys(parsed.liveCodeBench).length,
      bigCodeBenchKeys: Object.keys(parsed.bigCodeBench).length,
      aiderKeys: Object.keys(parsed.aiderPolyglot).length,
      alpacaEvalKeys: Object.keys(parsed.alpacaEval).length,
      evalPlusKeys: Object.keys(parsed.evalPlus).length,
      eqBenchKeys: Object.keys(parsed.eqBench4).length,
      openRouterKeys: Object.keys(parsed.openRouter).length,
    },
    ...parsed,
    errors,
  }

  try {
    mkdirSync(dataDir, { recursive: true })
    writeFileSync(cacheFile, JSON.stringify(payload), 'utf8')
  } catch {}

  return { ...payload, fromCache: false }
}

export function matchModelBenchmark(modelName, benchmarks) {
  const keys = modelMatchKeys(modelName)
  const hit = {
    liveBench: null,
    lmArena: null,
    bfcl: null,
    swe: null,
    liveCode: null,
    bigCode: null,
    aider: null,
    alpaca: null,
    evalPlus: null,
    eqBench: null,
    openRouter: null,
  }
  const mapKeys = [
    ['liveBench', 'liveBench'],
    ['lmArena', 'lmArenaText'],
    ['bfcl', 'bfcl'],
    ['swe', 'sweBench'],
    ['liveCode', 'liveCodeBench'],
    ['bigCode', 'bigCodeBench'],
    ['aider', 'aiderPolyglot'],
    ['alpaca', 'alpacaEval'],
    ['evalPlus', 'evalPlus'],
    ['eqBench', 'eqBench4'],
    ['openRouter', 'openRouter'],
  ]
  for (const k of keys) {
    for (const [outKey, srcKey] of mapKeys) {
      if (!hit[outKey] && benchmarks?.[srcKey]?.[k]) hit[outKey] = benchmarks[srcKey][k]
    }
  }
  return hit
}
