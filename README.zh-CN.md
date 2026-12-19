# dsh-newapi-pricing

DeepSeek Harness（DSH）的 New-API 中转站插件：实时价格与 24 小时可用率、基于 11 个公开
榜单的成本感知选型、模型身份校验，以及把 Provider、模型和密钥热同步进 DSH。

[English](README.md) | 简体中文

## 功能

- 当前中转站的价格与可用性：各分组美元单价（输入、输出、缓存、阶梯计费）、24 小时
  成功率、延迟、TPS、用量份额和 Key 权限。
- 模型选型：综合 11 个榜单（LiveBench 2.0、LMArena、BFCL、SWE-bench Verified、
  LiveCodeBench、BigCodeBench、Aider Polyglot、AlpacaEval 2.0、EvalPlus、
  EQ-Bench 4、OpenRouter 目录），按任务难度（light / medium / heavy / extreme）
  和实时价格排序。
- 身份校验：比对返回的模型名与中转站日志，多轮确定性 SHA-256 探测，严格的指令遵循
  金丝雀测试，以及原生 Tool Calling 探针。
- DSH 热同步：通过 DSH 自身的服务把 Provider 和模型写入 `cordis.patch.yml`，密钥写入
  `~/.dsh/.credentials.yaml`，无需重启。支持 Diff 预览，默认增量合并。
- 令牌管理、调用日志、余额、签到、兑换、订阅和站点信息。
- 向 DSH Agent 注册 `newapi-model-advisor` 技能。

## 安装

```bash
dsh plugin --profile desktop add dsh-newapi-pricing
```

也可以从 GitHub Release 的 tarball 安装：

```bash
dsh plugin --profile desktop add https://github.com/KawaiiSparkle/dsh-newapi-pricing/releases/latest/download/dsh-newapi-pricing.tgz
```

或在 DSH 中：设置 -> 插件 -> 添加插件，输入 `dsh-newapi-pricing`。

## 快速开始

1. 从设置或侧栏打开插件控制台。
2. 如果 DSH 的某个 Provider 已配置 New-API Key，插件会自动复用它；否则填写中转站地址
   和 API Key 或访问令牌（PAT）。
3. 在选型页挑一个模型，点 **校验身份**，再点 **同步到 DSH** 或 **设为默认**。

## Agent 工具

`newapi_balance`、`newapi_pricing`、`newapi_recommend_model`、`newapi_verify_model`、
`newapi_sync_dsh_models`、`newapi_set_dsh_default_model`、`newapi_probe`、
`newapi_logs`、`newapi_station_info`、`newapi_tokens`。

## 环境要求

- DeepSeek Harness >= 0.2.0-rc.2，Node.js >= 20
- 兼容 New-API 的中转站。完整支持 Steve3184/new-api；QuantumNous/new-api 在缺少扩展
  接口时自动降级。

## 安全

- DSH 凭据通过 `ctx.credentials` 写入 `~/.dsh/.credentials.yaml`，不写入 `cordis.patch.yml`。
- 插件本地密钥保存在 `~/.dsh/newapi-pricing/secrets.json`（权限 0600）。
- 所有写操作的 HTTP 接口要求本机回环地址，以及同源或 `dsh-app:` 的 Origin。

## 许可证

MIT
