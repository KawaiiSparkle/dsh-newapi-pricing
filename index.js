import { installApi } from './lib/api.js'
import { resolveRuntimeConfig } from './lib/config.js'
import { installSkill } from './lib/skill.js'
import { installTools } from './lib/tools.js'

export const name = 'dsh-newapi-pricing'
export const inject = ['tools']

export function apply(ctx, rawConfig = {}) {
  const logger = typeof ctx.logger === 'function' ? (ctx.logger('newapi-pricing') ?? console) : (ctx.logger ?? console)
  const config = resolveRuntimeConfig(rawConfig)

  ctx.effect(() => installTools(ctx, config), 'dsh-newapi-pricing: tools')
  installSkill(ctx, logger)

  try {
    installApi(ctx, config, logger)
  } catch (err) {
    logger?.warn?.(`[dsh-newapi-pricing] Web API 未注册: ${err?.message ?? err}`)
  }

  logger?.info?.(`[dsh-newapi-pricing] 已启用，默认站点: ${config.activeSiteUrl}`)
}
