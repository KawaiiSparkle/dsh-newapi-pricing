<div align="center">
  <img src="./icon.svg" width="84" height="84" alt="dsh-newapi-pricing logo" />
  <h1>dsh-newapi-pricing</h1>
  <p><b>DeepSeek Harness (DSH) 专用 New-API 全功能控制台：11 路官方榜单选型 · 模型验真防混流 · DSH 热配置全自动管家</b></p>
  <p>
    <a href="https://github.com/deepseek-ai/deepseek-harness"><img alt="DSH 版本要求" src="https://img.shields.io/badge/DSH-%3E%3D0.2.0--rc.2-4D6BFE?style=flat-square" /></a>
    <a href="https://www.npmjs.com/package/dsh-newapi-pricing"><img alt="npm 版本" src="https://img.shields.io/npm/v/dsh-newapi-pricing?style=flat-square&color=10B981" /></a>
    <img alt="Node.js" src="https://img.shields.io/badge/Node.js-%3E%3D20-339933?style=flat-square&logo=node.js&logoColor=white" />
    <a href="./LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-F59E0B?style=flat-square" /></a>
  </p>
  <p>
    <a href="./README.md">English</a> · <a href="./README_ZH.md"><b>简体中文</b></a>
  </p>
</div>

---

**dsh-newapi-pricing** 将任何基于 [new-api](https://github.com/QuantumNous/new-api) 或 [Steve3184/new-api](https://github.com/Steve3184/new-api) 的中转站，深度整合为 **DeepSeek Harness (DSH)** 内的「**第二网页端 + 全自动模型配置管家**」。

> 本项目授权 DSH Plugin（https://dsh-plugin.org/）收录本仓库，并在该站展示插件信息



无需再在中转站后台、第三方评测榜单和 `cordis.patch.yml` 之间反复切换：你可以在 DSH 内一站式查看实时分组价格与 24 小时可用率、联合 **11 路国际官方榜单**按任务难度挑选高性价比 Driver 模型、检测低价通道是否存在**别名替换或混流掺水**，并一键将模型列表、元数据与密钥**热写入 DSH（无需重启即刻生效）**。

---

## 核心特性

### 1. 零门槛中转站接入与「第二网页端」控制台
- **自动复用 DSH Key**：自动扫描 `@deepseek-ai/dsh-llm-pi-ai` 中已配置的 Provider（如 `s3ai-auto`），通过 `ctx.credentials` 自动解析密钥；同时支持在界面和工具中随时热切换任意中转站 URL。
- **全量定价与 24h 可用率矩阵**：聚合 `/api/pricing`、`/api/perf-metrics/summary`、`/api/rankings` 与 `/v1/models`，精确折算各分组美元单价（输入 / 输出 / 缓存 / 阶梯计费 `tiered_expr`）、24 小时成功率、延迟、吞吐（TPS）、全站使用率份额以及当前 Key 的真实模型权限。
- **完整账号与令牌控制台**：支持 Access Token (PAT)、账密与 2FA 二次验证登录；完整覆盖令牌增删改查/明文查看/重置额度、个人与令牌级调用日志、卡密兑换、返佣划转、订阅续费偏好与每日签到。

### 2. 11 路国际官方榜单 + 成本感知选型引擎
结合中转站实时价格、24h 稳定性、Key 权限与 **11 个不同官方机构/项目的直连榜单与目录**（本地 12 小时缓存），按任务难度（`light` / `medium` / `heavy` / `extreme`）智能加权排序：

| 数据源 | 官方机构 / 项目 | 核心评测维度 |
| :--- | :--- | :--- |
| **LiveBench 2.0** | LiveBench (`livebench.ai`) | 无污染长程 Agentic、推理、编程、浏览器、数据分析、研究与设计 |
| **LMArena** | LMSYS / LMArena | 人类盲测偏好 Elo 评分 |
| **BFCL** | UC Berkeley Gorilla | Function Calling 与多轮工具调用准确率 |
| **SWE-bench Verified** | Princeton / SWE-bench | 真实 GitHub 仓库 Issue 修复解决率 |
| **LiveCodeBench** | LiveCodeBench | 无污染算法与竞赛编程 `pass@1` |
| **BigCodeBench** | BigCode Project | 复杂工程编程与多库调用能力 |
| **Aider Polyglot** | Aider | 多语言代码编辑通过率 |
| **AlpacaEval 2.0** | Stanford Tatsu Lab | 长度受控指令遵循胜率 |
| **EvalPlus** | EvalPlus | HumanEval+ / MBPP+ 代码生成能力 |
| **EQ-Bench 4** | EQ-Bench | 分析深度、多轮对话自然度 Elo |
| **OpenRouter Catalog** | OpenRouter API | 上下文窗口大小、原生 `tools` 与 `reasoning` 参数支持 |

### 3. 四重模型身份与校验值检测（防别名替换 / 防混流）
在把低价渠道或新上线模型设为 Agent 主力 Driver 前，先跑一遍真身核验：
1. **返回模型名与日志反查**：比对响应体 `model` 及站点 `/api/log/token` 中实际记录的 `returned_model`、`matched_tier` 与 `billing_mode`。
2. **确定性 SHA-256 校验和**：以 `temperature=0` + 固定 `seed` 连续请求多轮，比对每轮输出的 SHA-256 摘要与 `system_fingerprint` 一致性，快速识别后端多上游混流。
3. **严格指令遵循校验**：检测模型是否严格响应金丝雀指令。
4. **原生 Tool Calling 探针**：实际下发 `function` 工具定义，确认该中转分组未吞掉或阉割 `tool_calls`。

### 4. DSH 模型全自动配置闭环（免重启热生效）
- **原生服务热写入**：直接调用 DSH 内核 `ctx.configEditor`、`ctx.credentials` 与 `ctx.agentDefaultModel`，将 Provider 与模型写入 `cordis.patch.yml`，密钥安全托管到 `~/.dsh/.credentials.yaml`，改完**立即热生效，无需重启 DSH**。
- **三层元数据自动补全**：自动联动 **`models.dev/api.json` → OpenRouter 目录 → 家族规则**，自动补齐 `contextWindow`、`maxTokens`、视觉输入模态 `['text', 'image']`、思考强度档位 `reasoningEfforts`（`off/low/medium/high/xhigh/max`）以及 `openai-completions` 兼容开关（`supportsDeveloperRole: false, supportsStore: false`）。
- **增量合并 + Diff 预览**：默认采用安全的增量合并（`merge`）模式，不删除已有模型配置，写入前可预览完整变更明细。
- **按特价分组一键建 Key + 建路由**：在已登录 PAT 时，选定任意低倍率/特价分组（如 `Codex (Special Offer)`、`CNCheap2`），插件可一键在站点生成该分组专属令牌 → 写入 `.credentials.yaml` → 注册成独立的 DSH Provider 路由。
- **一键切换默认 / 辅助模型**：支持热切换新会话默认 Driver 模型（缺失时自动补录元数据），并可同步更新会话标题模型与 `dsh-better-sidebar` 的 Git Commit 模型。

### 5. 插件内置运行时 Skill（`newapi-model-advisor`）
插件启动时自动向 DSH 运行时注册 `newapi-model-advisor` 技能，让 Agent 与 Subagent 在收到「挑最划算的模型 / 验证模型真身 / 同步配进 DSH」类指令时自动按标准工作流协同执行。

---

## 安装方式

### 方式一：通过 npm 一键安装（推荐）

```bash
# 将 desktop 替换为你当前使用的 profile（如 desktop 或 web）
dsh plugin --profile desktop add dsh-newapi-pricing
```

### 方式二：通过 GitHub Release 安装

```bash
dsh plugin --profile desktop add https://github.com/KawaiiSparkle/dsh-newapi-pricing/releases/latest/download/dsh-newapi-pricing.tgz
```

### 方式三：在 DSH 界面安装
1. 打开 **设置 → 插件 → 添加插件**（或插件管理页）。
2. 输入 `dsh-newapi-pricing`（或填入 Release `.tgz` 下载链接）完成安装。
3. 安装后在设置或插件详情页即可打开 **New-API 全功能控制台**。

> 默认配置模板（[`cordis.patch.yml`](./cordis.patch.yml)）：
> ```yaml
> - insert:
>     - id: dsh-newapi-pricing
>       name: dsh-newapi-pricing
>       config:
>         defaultSiteUrl: https://s3.ink
>         requestTimeoutMs: 15000
> ```
> 无需手动改配置，所有站点切换与 DSH 模型配置均可在前端或通过对话直接完成。

---

## Web 控制台功能页一览

| 标签页 | 主要能力 |
| :--- | :--- |
| **模型定价与可用性** | Key/账号余额看板、分组倍率筛选、10+ 排序维度、全站使用率公示板、单模型测速、JSON 导出 |
| **智能选型 (榜单+成本)** | 11 路官方榜单 + 成本加权推荐，每行支持一键 **校验身份**、**同步到 DSH**、**设为默认** |
| **DSH 自动配置** | 变更 Diff 预览、增量/覆盖同步 `llm-pi-ai`、默认/标题/Git Commit 模型热切换、特价分组一键建 Key 建路由 |
| **调用日志与看板** | Token 级与账号级调用日志、首字延迟 (FRT)、缓存命中统计、按日消耗趋势 |
| **令牌管理 (API Keys)** | 站点令牌创建/编辑/删除/查看明文/重置已用额度、一键在插件内启用 |
| **个人中心 / 兑换 / 订阅** | 充值记录、兑换码充值、返佣额度划转、订阅计划与自动续费管理、每日签到 |
| **站点公告与监控** | 站点公告、系统版本、全站实时 RPM/TPM、Uptime 服务监控、用户消耗榜 |

---

## Agent 工具清单

插件向 DSH Agent 注册了 **10 个开箱即用的原生工具**（在 Deep PTC 模式下可直接通过 `tools.newapi_*` 调用）：

| 工具名 | 功能说明 |
| :--- | :--- |
| `newapi_balance` | 查询当前 Key 余额、令牌限额及所属账号额度（自动复用 DSH Provider Key） |
| `newapi_pricing` | 拉取并聚合定价、24h 成功率/延迟、使用率排行、分组倍率及 Key 模型权限 |
| `newapi_recommend_model` | 结合 11 路官方榜单、实时价格、24h 可用性与任务难度推荐性价比最高的 Driver 模型 |
| `newapi_verify_model` | 四重模型身份核验（返回模型名、确定性 SHA-256 校验和、日志反查、Tool Calling 探针） |
| `newapi_sync_dsh_models` | 自动补全元数据并将站点模型同步至 `llm-pi-ai`、密钥写入 `.credentials.yaml`（支持 `dry_run` 预览） |
| `newapi_set_dsh_default_model` | 查询当前 DSH 配置或热切换默认模型（缺失自动补录，可选联动标题/Commit 模型） |
| `newapi_probe` | 对指定模型发起 `max_tokens=1` 最小化实测请求，验证连通性与真实延迟 |
| `newapi_logs` | 拉取最近 `/api/log/token` 日志，统计开销、FRT、缓存命中与模型分布 |
| `newapi_station_info` | 获取站点公告、版本、全站 RPM/TPM、Uptime 监控及个人账号概况 |
| `newapi_tokens` | 列出已登录账号下的全部 API 令牌、所属分组及剩余额度 |

---

## 后端 HTTP API

所有接口均挂载在 DSH Web 服务的 `/dsh-newapi-pricing/api` 前缀下，所有写操作均强制校验 **本机回环 + 同源 Origin**：

<details>
<summary>展开查看全部 23 个 API 路由</summary>

- `GET /state` — 获取运行状态、有效目标与自动发现的 DSH Providers（密钥全脱敏）
- `POST /config` — 切换活跃站点 URL、Provider ID 或 Key 优先级
- `POST / DELETE /secret` — 保存或清除 `~/.dsh/newapi-pricing/secrets.json` 中的站点密钥/PAT
- `GET /public-info` — 站点公告、版本、实时负载、Uptime 与消耗排行榜
- `POST /auth/login` · `POST /auth/2fa` · `POST /auth/logout` — 账密、2FA 与登出管理
- `GET /account/profile` · `POST /account/checkin` — 个人资料、可用分组与每日签到
- `GET / POST /tokens` — 令牌列表、增删改、查看明文、重置额度与一键启用
- `GET /logs/self` · `GET /logs` — 账号级与 Token 级调用日志
- `GET / POST /billing` — 充值记录、兑换码、返佣划转与订阅操作
- `GET /balance` · `GET /overview` — 余额与全量定价聚合
- `GET /recommend` — 11 路官方榜单 + 成本加权推荐引擎
- `POST /verify-model` · `POST /probe` — 模型身份验真与连通性测速
- `GET /dsh-sync/state` · `POST /dsh-sync/preview` · `POST /dsh-sync/apply` · `POST /dsh-sync/default-model` · `POST /dsh-sync/provision-group` — DSH 自动配置、Diff 预览、默认模型切换与分组建路由

</details>

---

## 安全与隐私设计

- **配置文件零明文密钥**：同步到 DSH 的所有中转站 API Key 均通过 `ctx.credentials.set()` 写入 `~/.dsh/.credentials.yaml`，`cordis.patch.yml` 中仅保留环境变量引用名（如 `S3AI_AUTO_API_KEY`）。
- **本地凭证隔离存储**：插件内保存的站点 PAT / Cookie / Key 仅存放在 `~/.dsh/newapi-pricing/secrets.json`（文件权限 `0600`），API 响应与界面展示均自动脱敏。
- **跨站写入防护**：所有 `POST` / `DELETE` 接口均校验本机回环地址与可信 `Origin`（同源或 `dsh-app:`）。

---

## 兼容性

- **适配中转站**：完整支持 [Steve3184/new-api](https://github.com/Steve3184/new-api)（含 `/api/perf-metrics/summary`、`/api/rankings`、`model_order`、阶梯计费与订阅计划），同时兼容上游 [QuantumNous/new-api](https://github.com/QuantumNous/new-api)（扩展接口缺失时自动优雅降级）。
- **环境要求**：DeepSeek Harness `>= 0.2.0-rc.2`，Node.js `>= 20`。

---

## 开源协议

[MIT](./LICENSE)

<div align="right">
  <a href="https://github.com/deepseek-ai/deepseek-harness"><img src="https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white" alt="powered by dsh" /></a>
</div>
