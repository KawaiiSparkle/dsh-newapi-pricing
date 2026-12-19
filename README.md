# dsh-newapi-pricing

[![npm](https://img.shields.io/npm/v/dsh-newapi-pricing)](https://www.npmjs.com/package/dsh-newapi-pricing)
[![License: MIT](https://img.shields.io/badge/License-MIT-F59E0B.svg)](./LICENSE)

DeepSeek Harness (DSH) plugin for New-API relay stations: live pricing and 24h
availability, a cost-aware model advisor over 11 public benchmarks, model identity
checks, and hot-syncing of providers, models and keys into DSH.

English | [简体中文](README.zh-CN.md)

## Features

- Pricing and availability for the current relay: per-group USD prices (input,
  output, cache, tiered billing), 24h success rate, latency, TPS, usage share and
  key permissions.
- Model advisor: ranks candidates against 11 benchmark sources (LiveBench 2.0,
  LMArena, BFCL, SWE-bench Verified, LiveCodeBench, BigCodeBench, Aider Polyglot,
  AlpacaEval 2.0, EvalPlus, EQ-Bench 4, OpenRouter catalog), weighted by task
  difficulty (light / medium / heavy / extreme) and live price.
- Identity checks: returned model name and relay log, deterministic SHA-256
  probes, a strict instruction-following canary, and a native tool-calling probe.
- DSH hot-sync: writes provider and model entries to `cordis.patch.yml` and keys to
  `~/.dsh/.credentials.yaml` through DSH's own services; changes apply without a
  restart. Diff preview, merge mode by default.
- Token manager, request logs, balance, check-in, redemption, subscriptions and site
  info.
- Registers the `newapi-model-advisor` skill for DSH agents.

## Install

```bash
dsh plugin --profile desktop add dsh-newapi-pricing
```

Or from a GitHub Release tarball:

```bash
dsh plugin --profile desktop add https://github.com/KawaiiSparkle/dsh-newapi-pricing/releases/latest/download/dsh-newapi-pricing.tgz
```

Or in DSH: Settings -> Plugins -> Add Plugin, then enter `dsh-newapi-pricing`.

## Quick start

1. Open the plugin console from Settings or the sidebar.
2. If a DSH provider already holds a New-API key, the plugin picks it up. Otherwise
   enter the relay URL and an API key or access token (PAT).
3. Pick a model in the advisor, run **Verify identity**, then **Sync to DSH**
   and/or **Set default**.

## Agent tools

`newapi_balance`, `newapi_pricing`, `newapi_recommend_model`, `newapi_verify_model`,
`newapi_sync_dsh_models`, `newapi_set_dsh_default_model`, `newapi_probe`,
`newapi_logs`, `newapi_station_info`, `newapi_tokens`.

## Requirements

- DeepSeek Harness >= 0.2.0-rc.2, Node.js >= 20
- A New-API compatible relay. Steve3184/new-api is fully supported; QuantumNous/new-api
  works with graceful degradation where extended endpoints are absent.

## Security

- DSH credentials go through `ctx.credentials` to `~/.dsh/.credentials.yaml`, never
  into `cordis.patch.yml`.
- Plugin-local secrets live in `~/.dsh/newapi-pricing/secrets.json` (mode 0600).
- Mutating HTTP endpoints require a loopback socket and a same-origin or `dsh-app:`
  Origin.

## License

MIT
