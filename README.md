<div align="center">
  <img src="./icon.svg" width="84" height="84" alt="dsh-newapi-pricing logo" />
  <h1>dsh-newapi-pricing</h1>
  <p><b>A full-featured New-API control plane, 11-benchmark cost-aware model advisor, identity verifier, and automated DSH configurator for DeepSeek Harness</b></p>
  <p>
    <a href="https://github.com/deepseek-ai/deepseek-harness"><img alt="DSH Version" src="https://img.shields.io/badge/DSH-%3E%3D0.2.0--rc.2-4D6BFE?style=flat-square" /></a>
    <a href="https://www.npmjs.com/package/dsh-newapi-pricing"><img alt="npm version" src="https://img.shields.io/npm/v/dsh-newapi-pricing?style=flat-square&color=10B981" /></a>
    <img alt="Node.js" src="https://img.shields.io/badge/Node.js-%3E%3D20-339933?style=flat-square&logo=node.js&logoColor=white" />
    <a href="./LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-F59E0B?style=flat-square" /></a>
  </p>
  <p>
    <a href="./README.md"><b>English</b></a> · <a href="./README_ZH.md">简体中文</a>
  </p>
</div>

---

**dsh-newapi-pricing** turns any [new-api](https://github.com/QuantumNous/new-api) / [Steve3184/new-api](https://github.com/Steve3184/new-api) relay station into a first-class, deeply integrated **"Second Web UI + Automated Model Ops"** inside **DeepSeek Harness (DSH)**.
> This project authorizes [DSH Plugin](https://dsh-plugin.org) to list this repository and display its plugin information on the site.
Instead of jumping back and forth between relay dashboards, leaderboard websites, and `cordis.patch.yml`, you can inspect live pricing & 24h availability, rank models against **11 official international leaderboards**, verify whether a cheap channel silently swaps or mixes models, and **hot-sync providers, models, metadata, and API keys directly into DSH** without restarting.

---

## Key Features

### 1. Zero-Friction Relay Discovery & "Second Web UI"
- **Auto-Reuse DSH Keys**: Automatically discovers configured providers in `@deepseek-ai/dsh-llm-pi-ai` (e.g. `s3ai-auto`), resolves keys via `ctx.credentials`, and supports hot-switching any relay URL at runtime.
- **Full Pricing & Availability Matrix**: Aggregates `/api/pricing`, `/api/perf-metrics/summary`, `/api/rankings`, and `/v1/models` to show USD input/output/cache prices per group, tiered billing (`tiered_expr`), 24h success rate, latency, TPS, usage share, and current key permissions.
- **Account & Token Console**: Supports Access Token (PAT), username/password, and 2FA login, plus full token CRUD (create/update/delete/reveal/reset quota), personal logs (`/api/log/self`), redemption top-ups, affiliate transfers, subscriptions, and daily check-ins.

### 2. Cost-Aware Advisor Across 11 Official Benchmarks
Combines real-time relay prices, 24h success rates, and key permissions with **11 independent official leaderboards & catalogs** (cached locally for 12 hours), weighted by task difficulty (`light`, `medium`, `heavy`, `extreme`):

| Source | Institution / Project | Primary Evaluation Signal |
| :--- | :--- | :--- |
| **LiveBench 2.0** | LiveBench (`livebench.ai`) | Contamination-free Long Agentic, Reasoning, Coding, Browser, Data, Research, Design |
| **LMArena** | LMSYS / LMArena | Human blind-test preference Elo |
| **BFCL** | UC Berkeley Gorilla | Function Calling & multi-turn tool-use accuracy |
| **SWE-bench Verified** | Princeton / SWE-bench | Real-world GitHub issue resolution rate |
| **LiveCodeBench** | LiveCodeBench | Contamination-free algorithmic & competitive coding `pass@1` |
| **BigCodeBench** | BigCode Project | Complex software engineering & multi-library programming |
| **Aider Polyglot** | Aider | Multi-language code editing pass rate |
| **AlpacaEval 2.0** | Stanford Tatsu Lab | Length-controlled instruction-following win rate |
| **EvalPlus** | EvalPlus | HumanEval+ / MBPP+ code generation |
| **EQ-Bench 4** | EQ-Bench | Analytical depth, multi-turn nuance & Elo |
| **OpenRouter Catalog** | OpenRouter API | Context window, native `tools` & `reasoning` parameter support |

### 3. 4-Layer Model Identity & Integrity Verification
Detects silent model aliasing, degraded routing, stripped tool-calling, or mixed upstreams before you commit a model as your Agent Driver:
1. **Returned Model & Log Audit**: Compares response `model` and `/api/log/token` `returned_model` / `matched_tier` / `billing_mode` against what you requested.
2. **Deterministic Output Checksum**: Runs multi-round `temperature=0` + fixed `seed` probes and compares SHA-256 output digests and `system_fingerprint` consistency across rounds.
3. **Strict Instruction Following**: Verifies exact canary output without formatting drift.
4. **Native Tool-Calling Probe**: Dispatches a real `function` tool schema to confirm the relay group preserves native `tool_calls`.

### 4. Automated DSH Model & Credential Configuration (Hot-Reload)
- **Live Provider & Model Sync**: Uses DSH's native `ctx.configEditor`, `ctx.credentials`, and `ctx.agentDefaultModel` services to write routes into `cordis.patch.yml` and store secrets safely in `~/.dsh/.credentials.yaml` — taking effect immediately with **zero restart**.
- **3-Tier Metadata Auto-Fill**: Automatically enriches every synced model's `contextWindow`, `maxTokens`, `input` modalities (`['text', 'image']`), `reasoningEfforts` (`off/low/medium/high/xhigh/max`), and `openai-completions` `compat` flags via **`models.dev/api.json` → OpenRouter → family heuristics**.
- **Safe Merge & Diff Preview**: Defaults to incremental `merge` mode (never deletes existing configured models) with a pre-write Diff preview.
- **One-Click Group Isolation**: While signed in with a PAT, create a dedicated relay token for a discounted/special group (e.g. `Codex (Special Offer)`, `CNCheap2`), save its key to `.credentials.yaml`, and register an isolated DSH provider route in one click.
- **Default & Auxiliary Model Switching**: Switch the default conversation model (`agent-default-model`), session-title model, and Git commit-message model in one step.

### 5. Bundled Runtime Skill (`newapi-model-advisor`)
Registers the `newapi-model-advisor` skill directly into DSH's runtime `skills` registry so Agents and Subagents automatically follow the inspect → benchmark → verify → auto-configure workflow.

---

## Installation

### Option 1: Install from npm (Recommended)

```bash
# Replace desktop with your active DSH profile, e.g. desktop or web
dsh plugin --profile desktop add dsh-newapi-pricing
```

### Option 2: Install from GitHub Release Tarball

```bash
dsh plugin --profile desktop add https://github.com/KawaiiSparkle/dsh-newapi-pricing/releases/latest/download/dsh-newapi-pricing.tgz
```

### Option 3: Install in the DSH Web UI
1. Open **Settings → Plugins → Add Plugin** (or **Plugin Manager**).
2. Enter `dsh-newapi-pricing` (or paste the release `.tgz` URL) and install.
3. Open the **New-API 全功能控制台** tab in Settings / Sidebar.

> Default configuration via [`cordis.patch.yml`](./cordis.patch.yml):
> ```yaml
> - insert:
>     - id: dsh-newapi-pricing
>       name: dsh-newapi-pricing
>       config:
>         defaultSiteUrl: https://s3.ink
>         requestTimeoutMs: 15000
> ```
> You can switch to any new-api URL directly from the UI or via tool arguments without editing YAML.

---

## Web Console Tabs

| Tab | Capabilities |
| :--- | :--- |
| **模型定价与可用性** (Pricing & Availability) | KPI cards (balance, allowed models, 24h health), group multiplier selector, 10+ sort modes, usage leaderboard, live latency probe, JSON export |
| **智能选型 (榜单+成本)** (Model Advisor) | Difficulty-weighted ranking across 11 benchmarks, **Verify Identity** button, **Sync to DSH** & **Set Default** per row |
| **DSH 自动配置** (DSH Auto-Config) | Diff preview, incremental/replace sync into `llm-pi-ai`, default/title/commit model switching, one-click group token provisioning |
| **调用日志与看板** (Logs & Analytics) | Token-level or account-level request logs, FRT, cache hit tokens, daily quota chart |
| **令牌管理 (API Keys)** (Token Manager) | Create, edit, delete, reveal, reset quota, or activate any site token inside the plugin |
| **个人中心 / 兑换 / 订阅** (Account & Billing) | Top-up history, redemption code, affiliate quota transfer, subscription plans & auto-renew, daily check-in |
| **站点公告与监控** (Public Info & Uptime) | Announcements, system version, live RPM/TPM traffic, Uptime monitors, user consumption leaderboard |

---

## Agent Tools Reference

All 10 tools are exposed to DSH Agents (including Deep PTC `run_code` SDK):

| Tool Name | Purpose |
| :--- | :--- |
| `newapi_balance` | Check key quota, token limits, and account balance (auto-reuses DSH provider keys) |
| `newapi_pricing` | Query aggregated pricing, 24h metrics, usage rankings, group multipliers, and key permissions |
| `newapi_recommend_model` | Rank candidate Driver models across 11 official benchmarks + real-time cost & availability |
| `newapi_verify_model` | Run 4-layer identity, deterministic checksum, log audit, and native tool-calling verification |
| `newapi_sync_dsh_models` | Sync models & enriched metadata into `llm-pi-ai` and store credentials in `.credentials.yaml` (supports `dry_run`) |
| `newapi_set_dsh_default_model` | Inspect or hot-switch DSH default model (auto-syncs missing models; optional title/commit model sync) |
| `newapi_probe` | Minimal `max_tokens=1` connectivity & latency check |
| `newapi_logs` | Summarize recent `/api/log/token` spend, FRT, cache tokens, and per-model breakdown |
| `newapi_station_info` | Fetch site announcements, version, RPM/TPM load, uptime monitors, and user profile |
| `newapi_tokens` | List account API tokens with group, remaining quota, and model limits |

---

## HTTP Endpoints

All plugin endpoints are mounted under `/dsh-newapi-pricing/api` on the DSH Web server and restricted to **loopback + same-origin** requests for all mutating operations:

<details>
<summary>Expand full API endpoint list (23 routes)</summary>

- `GET /state` — Runtime config, active target & discovered DSH providers (secrets masked)
- `POST /config` — Switch active site URL, provider ID, or key preference
- `POST / DELETE /secret` — Store or clear local site API Key / PAT in `~/.dsh/newapi-pricing/secrets.json`
- `GET /public-info` — Site status, announcements, traffic, uptime, and user rankings
- `POST /auth/login`, `POST /auth/2fa`, `POST /auth/logout` — Password, 2FA, and session management
- `GET /account/profile`, `POST /account/checkin` — User profile, groups, and check-in
- `GET / POST /tokens` — List, create, update, delete, reveal, reset quota, or apply token
- `GET /logs/self`, `GET /logs` — Account-level and token-level logs
- `GET / POST /billing` — Top-ups, redemptions, affiliate transfers, and subscription preferences
- `GET /balance`, `GET /overview` — Balance & full pricing aggregation
- `GET /recommend` — 11-benchmark cost-aware recommendation engine
- `POST /verify-model`, `POST /probe` — 4-layer identity verification & single-shot probe
- `GET /dsh-sync/state`, `POST /dsh-sync/preview`, `POST /dsh-sync/apply`, `POST /dsh-sync/default-model`, `POST /dsh-sync/provision-group` — DSH automated configuration endpoints

</details>

---

## Security & Privacy

- **Zero Plaintext Secrets in Config**: Relay API keys managed for DSH are written through `ctx.credentials.set()` into `~/.dsh/.credentials.yaml`, never into `cordis.patch.yml`.
- **Restricted Local Storage**: Plugin-side PATs/cookies/keys reside strictly in `~/.dsh/newapi-pricing/secrets.json` with `0600` permissions and are always masked in API responses and logs.
- **CSRF & Remote Access Guard**: All `POST` / `DELETE` endpoints validate loopback socket origin and trusted `Origin` headers (`same-origin` or `dsh-app:`).

---

## Compatibility

- **Supported Relays**: [Steve3184/new-api](https://github.com/Steve3184/new-api) (full support including `/api/perf-metrics/summary`, `/api/rankings`, `model_order`, tiered billing, and subscriptions) and upstream [QuantumNous/new-api](https://github.com/QuantumNous/new-api) (gracefully degrades missing extended fields).
- **Requirements**: DeepSeek Harness `>= 0.2.0-rc.2`, Node.js `>= 20`.

---

## License

[MIT](./LICENSE)

<div align="right">
  <a href="https://github.com/deepseek-ai/deepseek-harness"><img src="https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white" alt="powered by dsh" /></a>
</div>
