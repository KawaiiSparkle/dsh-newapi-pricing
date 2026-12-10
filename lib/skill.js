export const SKILL_NAME = 'newapi-model-advisor'
export const SKILL_SOURCE = 'plugin-dsh-newapi-pricing'

export const SKILL_DESCRIPTION =
  '基于中转站实时价格、24h 可用性、Key 权限与国际榜单 (SWE-bench/Aider/EvalPlus/OpenRouter) 进行成本感知的 Driver 模型筛选、资料分析与模型校验值/真实身份核验。'

export const SKILL_WHEN_TO_USE =
  '当用户想根据任务难度与预算选出最合适的 Driver 模型、需要对比中转站分组价格与国际榜单能力、排查模型是否被别名替换/掺水（检测校验值/system_fingerprint/returned_model）、或需要调度 Agent 进行多模型选型评估时。'

export const SKILL_CONTENT = [
  '# New-API 成本感知模型选型与身份核验工作流',
  '',
  '你正在使用 dsh-newapi-pricing 插件内置的选型分析技能。遇到「找最划算的模型 / 按难度配 Driver 模型 / 验证模型真身与防掺水」任务时，按下面流程执行：',
  '',
  '## 1. 盘点当前站点与 Key 资产',
  '- 先调用 newapi_balance 确认当前自动复用的 DSH Provider Key、所属分组、剩余额度与是否受限。',
  '- 如有明确目标站或需切换站点，在工具参数传 site_url（默认自动匹配 DSH 配置，当前如 https://s3.ink）。',
  '- 需要看站点整体情况或近期调用开销时，可补充调用 newapi_station_info 与 newapi_logs。',
  '',
  '## 2. 按任务难度拉取国际榜单 + 成本加权候选',
  '调用 newapi_recommend_model：',
  '- 轻量高频 (difficulty: "light")：总结、翻译、批处理、日常问答 —— 成本权重 50%，优先低价/免费高速模型。',
  '- 日常开发 (difficulty: "medium")：常规编码、工具调用、单轮修改 —— 能力权重 45%、成本 30%、可用性 25%。',
  '- 复杂工程 (difficulty: "heavy")：长程 Agent Driver、复杂调试、多文件重构 —— 能力权重 65%，结合 SWE-bench Verified 与 Aider Polyglot 筛高稳定模型。',
  '- 极限攻坚 (difficulty: "extreme")：疑难架构/高难度推理 —— 能力权重 80%。',
  '- 若需要核查具体某个分组倍率（如 CNCheap2 / CodexPro / ClaudeMax）或更多候选，调用 newapi_pricing 交叉比对 enableGroups、24h success_rate、延迟与 billingMode（注意区分 tiered_expr 阶梯计费）。',
  '',
  '## 3. 多模型并行资料分析（适合用 Agent / Subagent）',
  '当用户要同时评估多个候选模型或需要结合外部资料时：',
  '- 主 Agent 先用 newapi_recommend_model 过滤出当前 Key 有权限且 24h 可用率达标的 Top 3-5 候选；',
  '- 必要时可派发 Subagent 并行检索候选模型的最新评测资料，或结合 benchmarks（SWE-bench / Aider / EvalPlus）、OpenRouter 上下文与 Tool/Reasoning 支持情况、以及近 24h 实测日志中的 frtMs（首字延迟）和 cache_tokens 命中率做综合取舍。',
  '',
  '## 4. 模型身份与校验值检测（防别名替换 / 防混流）',
  '在正式把某个低价通道或新上线模型设为 Driver 前，务必调用 newapi_verify_model 进行真实身份核验：',
  '1. 返回模型名核验：检查 returnedModels 与站点日志 returnedModelInLog 是否与请求的 modelName 匹配（识别别名映射）；',
  '2. 指纹与确定性校验和：以 temperature=0 + 固定 seed 连续请求多轮，比对 system_fingerprint 与输出 SHA-256 校验和 outputChecksum（不一致往往说明后端挂载了多路不同模型混流）；',
  '3. 工具调用能力核验：发送真实 tools function calling 探针，确认该中转分组没有阉割或吞掉 tool_calls（对 Agent Driver 至关重要）；',
  '4. 综合输出：推荐模型 + 最优分组 + 预估 $/1M 成本 + 榜单依据 + 身份校验摘要 (identityDigest)。',
  '',
  '## 5. 自动写入 DSH 模型配置与设为默认模型',
  '当用户同意同步模型或切换默认 Driver 时，直接通过插件完成热配置（无需手动编辑 YAML）：',
  '- 先调用 newapi_sync_dsh_models（可先传 dry_run: true 预览 Diff），自动结合 models.dev 与 OpenRouter 补全 contextWindow / maxTokens / 视觉 input / reasoningEfforts，并安全托管 Key 至 .credentials.yaml；',
  '- 调用 newapi_set_dsh_default_model 热切换新会话默认模型（支持 auto_sync_if_missing 自动补录缺失模型，以及同步设置会话标题/Git Commit 模型）。',
].join('\n')

export function installSkill(ctx, logger = console) {
  if (typeof ctx?.inject !== 'function') return
  const register = (skills) => {
    if (typeof skills?.register !== 'function') return undefined
    try {
      return skills.register({
        name: SKILL_NAME,
        source: SKILL_SOURCE,
        description: SKILL_DESCRIPTION,
        whenToUse: SKILL_WHEN_TO_USE,
        content: SKILL_CONTENT,
      })
    } catch (err) {
      logger?.warn?.(`[dsh-newapi-pricing] skill register failed: ${err?.message ?? err}`)
      return undefined
    }
  }
  ctx.inject(['skills'], (skillCtx) => {
    const dispose = register(skillCtx.skills)
    if (typeof dispose === 'function') {
      skillCtx.effect(() => dispose, `dsh-newapi-pricing: skill ${SKILL_NAME}`)
    }
  })
}
