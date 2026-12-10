window.__ModuleLoader__.load({
  id: 'dsh-newapi-pricing',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useMemo, useCallback } = React

    const API = '/dsh-newapi-pricing/api'
    const PANEL_ID = 'newapi-pricing'

    async function apiFetch(path, options = {}) {
      const res = await fetch(`${API}${path}`, {
        ...options,
        headers: {
          ...(options.body ? { 'content-type': 'application/json' } : {}),
          ...(options.headers || {}),
        },
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || data.ok === false) {
        throw new Error(data.error || `HTTP ${res.status}`)
      }
      return data
    }

    const styles = {
      scrollHost: {
        width: '100%',
        height: '100%',
        overflowY: 'auto',
        overflowX: 'hidden',
        boxSizing: 'border-box',
      },
      page: {
        padding: '20px 24px 64px',
        maxWidth: '1280px',
        margin: '0 auto',
        boxSizing: 'border-box',
        color: 'var(--text-primary, #e5e7eb)',
        fontFamily: 'var(--font-sans, system-ui, -apple-system, sans-serif)',
        fontSize: '13px',
        lineHeight: 1.5,
      },
      header: {
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
        marginBottom: '14px',
      },
      title: { margin: 0, fontSize: '18px', fontWeight: 600 },
      sub: { margin: '2px 0 0', fontSize: '12px', opacity: 0.7 },
      card: {
        background: 'var(--bg-secondary, rgba(255,255,255,0.04))',
        border: '1px solid var(--border-primary, rgba(255,255,255,0.1))',
        borderRadius: '10px',
        padding: '14px 16px',
        marginBottom: '14px',
      },
      row: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' },
      tabs: {
        display: 'flex',
        flexWrap: 'wrap',
        gap: '6px',
        marginBottom: '14px',
        borderBottom: '1px solid var(--border-primary, rgba(255,255,255,0.1))',
        paddingBottom: '10px',
      },
      tabBtn: (active) => ({
        background: active ? 'var(--accent-primary, #3b82f6)' : 'var(--bg-secondary, rgba(255,255,255,0.04))',
        color: active ? '#fff' : 'inherit',
        border: '1px solid ' + (active ? 'transparent' : 'var(--border-primary, rgba(255,255,255,0.14))'),
        borderRadius: '8px',
        padding: '6px 13px',
        fontSize: '12px',
        fontWeight: active ? 600 : 500,
        cursor: 'pointer',
      }),
      input: {
        background: 'var(--bg-primary, rgba(0,0,0,0.22))',
        color: 'inherit',
        border: '1px solid var(--border-primary, rgba(255,255,255,0.16))',
        borderRadius: '6px',
        padding: '6px 10px',
        fontSize: '13px',
        outline: 'none',
      },
      select: {
        background: 'var(--bg-primary, rgba(0,0,0,0.22))',
        color: 'inherit',
        border: '1px solid var(--border-primary, rgba(255,255,255,0.16))',
        borderRadius: '6px',
        padding: '6px 10px',
        fontSize: '13px',
      },
      btn: {
        background: 'var(--accent-primary, #3b82f6)',
        color: '#fff',
        border: 'none',
        borderRadius: '6px',
        padding: '6px 12px',
        fontSize: '12px',
        fontWeight: 500,
        cursor: 'pointer',
      },
      btnGhost: {
        background: 'transparent',
        color: 'inherit',
        border: '1px solid var(--border-primary, rgba(255,255,255,0.18))',
        borderRadius: '6px',
        padding: '6px 10px',
        fontSize: '12px',
        cursor: 'pointer',
      },
      btnDanger: {
        background: 'rgba(239,68,68,0.16)',
        color: '#f87171',
        border: '1px solid rgba(239,68,68,0.35)',
        borderRadius: '6px',
        padding: '4px 9px',
        fontSize: '11px',
        cursor: 'pointer',
      },
      kpiGrid: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))',
        gap: '10px',
        marginBottom: '14px',
      },
      kpiCard: {
        background: 'var(--bg-secondary, rgba(255,255,255,0.04))',
        border: '1px solid var(--border-primary, rgba(255,255,255,0.1))',
        borderRadius: '10px',
        padding: '12px 14px',
      },
      kpiLabel: { fontSize: '11px', opacity: 0.68, marginBottom: '4px' },
      kpiVal: { fontSize: '20px', fontWeight: 600 },
      kpiHint: { fontSize: '11px', opacity: 0.72, marginTop: '3px' },
      badgeOk: {
        display: 'inline-block',
        padding: '2px 7px',
        borderRadius: '999px',
        fontSize: '11px',
        background: 'rgba(16,185,129,0.16)',
        color: '#34d399',
      },
      badgeNo: {
        display: 'inline-block',
        padding: '2px 7px',
        borderRadius: '999px',
        fontSize: '11px',
        background: 'rgba(239,68,68,0.16)',
        color: '#f87171',
      },
      badgeWarn: {
        display: 'inline-block',
        padding: '2px 7px',
        borderRadius: '999px',
        fontSize: '11px',
        background: 'rgba(245,158,11,0.16)',
        color: '#fbbf24',
      },
      tableWrap: {
        overflowX: 'auto',
        border: '1px solid var(--border-primary, rgba(255,255,255,0.1))',
        borderRadius: '10px',
      },
      table: { width: '100%', borderCollapse: 'collapse', fontSize: '12px' },
      th: {
        textAlign: 'left',
        padding: '9px 10px',
        borderBottom: '1px solid var(--border-primary, rgba(255,255,255,0.1))',
        background: 'var(--bg-secondary, rgba(255,255,255,0.04))',
        fontWeight: 600,
        whiteSpace: 'nowrap',
      },
      td: {
        padding: '8px 10px',
        borderBottom: '1px solid var(--border-primary, rgba(255,255,255,0.06))',
        verticalAlign: 'top',
      },
    }

    function PanelIcon() {
      return h('svg', {
        width: 18,
        height: 18,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      },
        h('rect', { x: 3, y: 4, width: 18, height: 16, rx: 2.5 }),
        h('path', { d: 'M7 9h10M7 13h6M7 17h4' }),
        h('circle', { cx: 17, cy: 15, r: 2.2 }),
      )
    }

    function formatUsd(v) {
      if (v === null || v === undefined || Number.isNaN(Number(v))) return '-'
      const n = Number(v)
      if (n === 0) return '$0'
      if (n < 0.01) return '$' + n.toFixed(4)
      return '$' + n.toFixed(2)
    }

    function formatTokens(n) {
      if (n === null || n === undefined || Number.isNaN(Number(n))) return '-'
      const v = Number(n)
      if (v >= 1e9) return (v / 1e9).toFixed(2) + 'B'
      if (v >= 1e6) return (v / 1e6).toFixed(1) + 'M'
      if (v >= 1e3) return (v / 1e3).toFixed(1) + 'K'
      return String(v)
    }

    function AuthPanel({ siteUrl, state, publicInfo, onDone }) {
      const [mode, setMode] = useState('pat')
      const [username, setUsername] = useState('')
      const [password, setPassword] = useState('')
      const [turnstileToken, setTurnstileToken] = useState('')
      const [twoFaCode, setTwoFaCode] = useState('')
      const [challenge, setChallenge] = useState(null)
      const [apiKey, setApiKey] = useState('')
      const [accessToken, setAccessToken] = useState('')
      const [userId, setUserId] = useState('')
      const [busy, setBusy] = useState(false)
      const [msg, setMsg] = useState('')

      const doPasswordLogin = async () => {
        setBusy(true)
        setMsg('')
        try {
          const res = await apiFetch('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ siteUrl, username, password, turnstileToken }),
          })
          if (res.requiresVerification) {
            setChallenge(res.challenge)
            setMsg('需要二次验证（2FA），请输入验证码')
          } else {
            setPassword('')
            setMsg('登录成功')
            onDone && onDone()
          }
        } catch (err) {
          setMsg('登录失败: ' + err.message)
        } finally {
          setBusy(false)
        }
      }

      const doVerify2Fa = async () => {
        setBusy(true)
        setMsg('')
        try {
          await apiFetch('/auth/2fa', {
            method: 'POST',
            body: JSON.stringify({
              siteUrl,
              code: twoFaCode,
              challenge_id: challenge?.challenge_id,
            }),
          })
          setChallenge(null)
          setTwoFaCode('')
          setMsg('2FA 验证成功并已登录')
          onDone && onDone()
        } catch (err) {
          setMsg('2FA 失败: ' + err.message)
        } finally {
          setBusy(false)
        }
      }

      const saveSecrets = async () => {
        setBusy(true)
        setMsg('')
        try {
          const payload = { siteUrl }
          if (apiKey.trim()) payload.apiKey = apiKey.trim()
          if (accessToken.trim()) payload.accessToken = accessToken.trim()
          if (userId.trim()) payload.userId = userId.trim()
          await apiFetch('/secret', { method: 'POST', body: JSON.stringify(payload) })
          setApiKey('')
          setAccessToken('')
          setMsg('凭证已保存并生效')
          onDone && onDone()
        } catch (err) {
          setMsg('保存失败: ' + err.message)
        } finally {
          setBusy(false)
        }
      }

      const doLogout = async () => {
        setBusy(true)
        setMsg('')
        try {
          await apiFetch('/auth/logout', { method: 'POST', body: JSON.stringify({ siteUrl }) })
          setMsg('已退出当前站点账号会话')
          onDone && onDone()
        } catch (err) {
          setMsg('退出失败: ' + err.message)
        } finally {
          setBusy(false)
        }
      }

      const clearAllSecrets = async () => {
        setBusy(true)
        setMsg('')
        try {
          await apiFetch('/secret?siteUrl=' + encodeURIComponent(siteUrl), { method: 'DELETE' })
          setMsg('已清除该站点本地保存的所有手动凭证')
          onDone && onDone()
        } catch (err) {
          setMsg('清除失败: ' + err.message)
        } finally {
          setBusy(false)
        }
      }

      const isLoggedIn = Boolean(state?.target?.hasAccessToken)

      return h('div', { style: styles.card },
        h('div', { style: { ...styles.row, justifyContent: 'space-between', marginBottom: '10px' } },
          h('div', { style: { fontWeight: 600 } },
            `站点账号登录与凭证中心 (${siteUrl})`),
          h('div', { style: styles.row },
            h('button', { style: styles.tabBtn(mode === 'pat'), onClick: () => setMode('pat') }, 'Access Token / API Key'),
            h('button', { style: styles.tabBtn(mode === 'password'), onClick: () => setMode('password') }, '账密登录'),
            isLoggedIn
              ? h('button', { style: styles.btnDanger, disabled: busy, onClick: doLogout }, '退出登录')
              : null,
          ),
        ),

        mode === 'pat'
          ? h('div', null,
              h('div', { style: { fontSize: '12px', opacity: 0.74, marginBottom: '8px' } },
                '推荐：对于开启 Turnstile/OAuth 的站点（如 s3.ink），可在站点「个人设置 → 安全/Access Token」生成一个系统访问令牌 (PAT) 贴入下方，即可解锁全部控制台功能（令牌管理、日志、账单、兑换、订阅等）；API Key 则会自动优先复用 DSH 模型配置。'),
              h('div', { style: { ...styles.row, marginBottom: '8px' } },
                h('input', {
                  type: 'password',
                  placeholder: '系统访问令牌 Access Token (解锁个人中心/令牌管理/账单)',
                  value: accessToken,
                  onChange: (e) => setAccessToken(e.target.value),
                  style: { ...styles.input, flex: '1 1 260px' },
                }),
                h('input', {
                  type: 'text',
                  placeholder: 'User ID (部分老令牌需要，PAT 可留空)',
                  value: userId,
                  onChange: (e) => setUserId(e.target.value),
                  style: { ...styles.input, width: '160px' },
                }),
                h('input', {
                  type: 'password',
                  placeholder: '可选：补充/覆盖 API Key (sk-...)',
                  value: apiKey,
                  onChange: (e) => setApiKey(e.target.value),
                  style: { ...styles.input, flex: '1 1 220px' },
                }),
              ),
              h('div', { style: styles.row },
                h('button', { style: styles.btn, disabled: busy, onClick: saveSecrets }, busy ? '保存中…' : '保存凭证'),
                h('button', { style: styles.btnGhost, disabled: busy, onClick: clearAllSecrets }, '清除手动凭证'),
              ),
            )
          : h('div', null,
              publicInfo?.turnstileCheck
                ? h('div', { style: { fontSize: '12px', color: '#fbbf24', marginBottom: '8px' } },
                    '提示：当前站点启用了 Turnstile 人机校验；若未开启人机免检，建议直接使用左侧「Access Token (PAT)」登录。')
                : null,
              !challenge
                ? h('div', { style: { ...styles.row, marginBottom: '8px' } },
                    h('input', {
                      type: 'text',
                      placeholder: '用户名 / 邮箱',
                      value: username,
                      onChange: (e) => setUsername(e.target.value),
                      style: { ...styles.input, flex: '1 1 180px' },
                    }),
                    h('input', {
                      type: 'password',
                      placeholder: '密码',
                      value: password,
                      onChange: (e) => setPassword(e.target.value),
                      style: { ...styles.input, flex: '1 1 180px' },
                    }),
                    publicInfo?.turnstileCheck
                      ? h('input', {
                          type: 'text',
                          placeholder: '可选：Turnstile Token',
                          value: turnstileToken,
                          onChange: (e) => setTurnstileToken(e.target.value),
                          style: { ...styles.input, flex: '1 1 180px' },
                        })
                      : null,
                    h('button', { style: styles.btn, disabled: busy, onClick: doPasswordLogin }, busy ? '登录中…' : '账密登录'),
                  )
                : h('div', { style: styles.row },
                    h('input', {
                      type: 'text',
                      placeholder: '输入 6 位 2FA 验证码',
                      value: twoFaCode,
                      onChange: (e) => setTwoFaCode(e.target.value),
                      style: { ...styles.input, width: '180px' },
                    }),
                    h('button', { style: styles.btn, disabled: busy, onClick: doVerify2Fa }, '验证 2FA'),
                  ),
            ),

        msg ? h('div', { style: { fontSize: '12px', marginTop: '8px', opacity: 0.9 } }, msg) : null,
      )
    }

    function TokensTab({ siteUrl, hasAccountAuth, onRequireAuth, onKeyChanged }) {
      const [tokens, setTokens] = useState([])
      const [total, setTotal] = useState(0)
      const [autoGroups, setAutoGroups] = useState([])
      const [keyword, setKeyword] = useState('')
      const [loading, setLoading] = useState(false)
      const [err, setErr] = useState('')
      const [revealed, setRevealed] = useState({})
      const [newName, setNewName] = useState('')
      const [newGroup, setNewGroup] = useState('default')
      const [newUnlimited, setNewUnlimited] = useState(true)
      const [newQuotaUsd, setNewQuotaUsd] = useState('10')

      const load = useCallback(async () => {
        if (!hasAccountAuth) return
        setLoading(true)
        setErr('')
        try {
          const qs = new URLSearchParams({ siteUrl, size: '50' })
          if (keyword.trim()) qs.set('keyword', keyword.trim())
          const res = await apiFetch('/tokens?' + qs.toString())
          setTokens(res.page?.items || [])
          setTotal(res.page?.total || 0)
          setAutoGroups(Array.isArray(res.autoGroups) ? res.autoGroups : [])
        } catch (e) {
          setErr(e.message)
        } finally {
          setLoading(false)
        }
      }, [siteUrl, hasAccountAuth, keyword])

      useEffect(() => { load() }, [load])

      if (!hasAccountAuth) {
        return h('div', { style: styles.card },
          h('div', { style: { fontWeight: 600, marginBottom: '6px' } }, '令牌管理 (API Keys)'),
          h('div', { style: { opacity: 0.78, marginBottom: '10px' } }, '需要登录站点账号或配置系统 Access Token (PAT) 后才能管理全部 API 令牌。'),
          h('button', { style: styles.btn, onClick: onRequireAuth }, '去登录 / 配置 Access Token'),
        )
      }

      const createToken = async () => {
        if (!newName.trim()) return setErr('请输入令牌名称')
        setErr('')
        try {
          await apiFetch('/tokens', {
            method: 'POST',
            body: JSON.stringify({
              siteUrl,
              action: 'create',
              token: {
                name: newName.trim(),
                group: newGroup || 'default',
                unlimited_quota: newUnlimited,
                remain_quota: newUnlimited ? 0 : Math.round(Number(newQuotaUsd || 0) * 500000),
              },
            }),
          })
          setNewName('')
          load()
        } catch (e) { setErr(e.message) }
      }

      const toggleStatus = async (t) => {
        try {
          await apiFetch('/tokens', {
            method: 'POST',
            body: JSON.stringify({
              siteUrl,
              action: 'update',
              token: { ...t, status: t.status === 1 ? 2 : 1 },
            }),
          })
          load()
        } catch (e) { setErr(e.message) }
      }

      const resetQuota = async (id) => {
        try {
          await apiFetch('/tokens', { method: 'POST', body: JSON.stringify({ siteUrl, action: 'reset_quota', id }) })
          load()
        } catch (e) { setErr(e.message) }
      }

      const deleteToken = async (id) => {
        try {
          await apiFetch('/tokens', { method: 'POST', body: JSON.stringify({ siteUrl, action: 'delete', id }) })
          load()
        } catch (e) { setErr(e.message) }
      }

      const revealKey = async (id) => {
        try {
          const res = await apiFetch('/tokens', { method: 'POST', body: JSON.stringify({ siteUrl, action: 'reveal', id }) })
          setRevealed((prev) => ({ ...prev, [id]: res.key }))
        } catch (e) { setErr(e.message) }
      }

      const useAsPluginKey = async (id) => {
        try {
          await apiFetch('/tokens', { method: 'POST', body: JSON.stringify({ siteUrl, action: 'use_in_plugin', id }) })
          onKeyChanged && onKeyChanged()
        } catch (e) { setErr(e.message) }
      }

      return h('div', null,
        h('div', { style: styles.card },
          h('div', { style: { fontWeight: 600, marginBottom: '8px' } }, `新建令牌 (当前共 ${total} 个)`),
          h('div', { style: styles.row },
            h('input', {
              type: 'text',
              placeholder: '令牌名称',
              value: newName,
              onChange: (e) => setNewName(e.target.value),
              style: { ...styles.input, width: '180px' },
            }),
            h('input', {
              type: 'text',
              placeholder: '分组 (如 default / auto)',
              value: newGroup,
              onChange: (e) => setNewGroup(e.target.value),
              style: { ...styles.input, width: '150px' },
            }),
            h('label', { style: { display: 'flex', alignItems: 'center', gap: '4px' } },
              h('input', { type: 'checkbox', checked: newUnlimited, onChange: (e) => setNewUnlimited(e.target.checked) }),
              '无限额度',
            ),
            !newUnlimited
              ? h('input', {
                  type: 'number',
                  placeholder: '额度($)',
                  value: newQuotaUsd,
                  onChange: (e) => setNewQuotaUsd(e.target.value),
                  style: { ...styles.input, width: '90px' },
                })
              : null,
            h('button', { style: styles.btn, onClick: createToken }, '创建令牌'),
            h('input', {
              type: 'text',
              placeholder: '搜索令牌…',
              value: keyword,
              onChange: (e) => setKeyword(e.target.value),
              style: { ...styles.input, marginLeft: 'auto', width: '170px' },
            }),
            h('button', { style: styles.btnGhost, disabled: loading, onClick: load }, loading ? '加载中…' : '刷新'),
          ),
          autoGroups.length > 0
            ? h('div', { style: { fontSize: '11px', opacity: 0.72, marginTop: '6px' } }, '可用 Auto 分组: ' + autoGroups.join(', '))
            : null,
        ),

        err ? h('div', { style: { ...styles.card, color: '#f87171' } }, err) : null,

        h('div', { style: styles.tableWrap },
          h('table', { style: styles.table },
            h('thead', null,
              h('tr', null,
                h('th', { style: styles.th }, '名称 / 分组'),
                h('th', { style: styles.th }, '状态'),
                h('th', { style: styles.th }, '剩余 / 已用额度'),
                h('th', { style: styles.th }, '密钥 (Key)'),
                h('th', { style: styles.th }, '操作'),
              ),
            ),
            h('tbody', null,
              tokens.map((t) => h('tr', { key: t.id },
                h('td', { style: styles.td },
                  h('div', { style: { fontWeight: 600 } }, t.name || `#${t.id}`),
                  h('div', { style: { fontSize: '11px', opacity: 0.7 } }, `分组: ${t.group || 'default'}`),
                ),
                h('td', { style: styles.td },
                  t.status === 1
                    ? h('span', { style: styles.badgeOk }, '已启用')
                    : h('span', { style: styles.badgeNo }, '已禁用'),
                ),
                h('td', { style: styles.td },
                  t.unlimited_quota
                    ? '无限额度'
                    : formatUsd(Number(t.remain_quota || 0) / 500000),
                  h('div', { style: { fontSize: '11px', opacity: 0.7 } }, `已用 ${formatUsd(Number(t.used_quota || 0) / 500000)}`),
                ),
                h('td', { style: styles.td },
                  revealed[t.id]
                    ? h('code', { style: { fontSize: '11px', userSelect: 'all' } }, revealed[t.id])
                    : h('span', { style: { opacity: 0.7 } }, t.key ? `sk-***${String(t.key).slice(-4)}` : '已隐藏'),
                ),
                h('td', { style: styles.td },
                  h('div', { style: styles.row },
                    h('button', { style: { ...styles.btnGhost, padding: '3px 7px', fontSize: '11px' }, onClick: () => revealKey(t.id) }, '查看Key'),
                    h('button', { style: { ...styles.btnGhost, padding: '3px 7px', fontSize: '11px' }, onClick: () => useAsPluginKey(t.id) }, '设为当前Key'),
                    h('button', { style: { ...styles.btnGhost, padding: '3px 7px', fontSize: '11px' }, onClick: () => toggleStatus(t) }, t.status === 1 ? '禁用' : '启用'),
                    h('button', { style: { ...styles.btnGhost, padding: '3px 7px', fontSize: '11px' }, onClick: () => resetQuota(t.id) }, '重置已用'),
                    h('button', { style: styles.btnDanger, onClick: () => deleteToken(t.id) }, '删除'),
                  ),
                ),
              )),
            ),
          ),
        ),
      )
    }

    function LogsTab({ siteUrl, providerId, hasKey, hasAccountAuth }) {
      const [mode, setMode] = useState(hasAccountAuth ? 'self' : 'token')
      const [tokenLogs, setTokenLogs] = useState(null)
      const [selfLogs, setSelfLogs] = useState(null)
      const [modelFilter, setModelFilter] = useState('')
      const [loading, setLoading] = useState(false)
      const [err, setErr] = useState('')

      const load = useCallback(async () => {
        setLoading(true)
        setErr('')
        try {
          if (mode === 'self' && hasAccountAuth) {
            const qs = new URLSearchParams({ siteUrl, size: '40' })
            if (modelFilter.trim()) qs.set('model_name', modelFilter.trim())
            const res = await apiFetch('/logs/self?' + qs.toString())
            setSelfLogs(res)
          } else if (hasKey) {
            const qs = new URLSearchParams({ siteUrl, providerId })
            const res = await apiFetch('/logs?' + qs.toString())
            setTokenLogs(res.logs)
          }
        } catch (e) {
          setErr(e.message)
        } finally {
          setLoading(false)
        }
      }, [mode, siteUrl, providerId, hasKey, hasAccountAuth, modelFilter])

      useEffect(() => { load() }, [load])

      return h('div', null,
        h('div', { style: styles.card },
          h('div', { style: styles.row },
            hasAccountAuth
              ? h('button', { style: styles.tabBtn(mode === 'self'), onClick: () => setMode('self') }, '账号全量日志 & 日看板 (/api/log/self)')
              : null,
            hasKey
              ? h('button', { style: styles.tabBtn(mode === 'token'), onClick: () => setMode('token') }, '当前 Key 调用日志 (/api/log/token)')
              : null,
            mode === 'self'
              ? h('input', {
                  type: 'text',
                  placeholder: '按模型名过滤…',
                  value: modelFilter,
                  onChange: (e) => setModelFilter(e.target.value),
                  style: { ...styles.input, width: '180px' },
                })
              : null,
            h('button', { style: styles.btn, disabled: loading, onClick: load }, loading ? '加载中…' : '刷新日志'),
          ),
        ),
        err ? h('div', { style: { ...styles.card, color: '#f87171' } }, err) : null,

        mode === 'token' && tokenLogs
          ? h('div', null,
              h('div', { style: styles.card },
                h('div', { style: { fontWeight: 600, marginBottom: '6px' } },
                  `最近 ${tokenLogs.summary.count} 条 · 累计消耗 ${formatUsd(tokenLogs.summary.totalCostUsd)} · 缓存命中 ${formatTokens(tokenLogs.summary.totalCacheTokens)} · 平均 FRT ${tokenLogs.summary.avgFrtMs ?? '-'}ms`),
                tokenLogs.modelStats?.length
                  ? h('div', { style: { fontSize: '12px', opacity: 0.78 } },
                      tokenLogs.modelStats.slice(0, 8).map((ms) => `${ms.modelName}(${ms.count}次/${formatUsd(ms.costUsd)})`).join(' · '))
                  : null,
              ),
              h('div', { style: styles.tableWrap },
                h('table', { style: styles.table },
                  h('thead', null,
                    h('tr', null,
                      h('th', { style: styles.th }, '时间'),
                      h('th', { style: styles.th }, '模型 / 分组'),
                      h('th', { style: styles.th }, 'Token (入/缓存/出)'),
                      h('th', { style: styles.th }, '消耗'),
                      h('th', { style: styles.th }, '耗时 / FRT'),
                      h('th', { style: styles.th }, '状态'),
                    ),
                  ),
                  h('tbody', null,
                    (tokenLogs.logs || []).slice(0, 100).map((l) => h('tr', { key: l.id || l.requestId },
                      h('td', { style: styles.td }, l.createdAt ? new Date(l.createdAt * 1000).toLocaleString() : '-'),
                      h('td', { style: styles.td }, l.modelName, l.group ? h('div', { style: { fontSize: '11px', opacity: 0.65 } }, l.group) : null),
                      h('td', { style: styles.td }, `${formatTokens(l.promptTokens)} / ${formatTokens(l.cacheTokens)} / ${formatTokens(l.completionTokens)}`),
                      h('td', { style: styles.td }, formatUsd(l.costUsd)),
                      h('td', { style: styles.td }, `${l.useTimeSec}s / ${l.frtMs ?? '-'}ms`),
                      h('td', { style: styles.td }, l.status === 'ok' ? h('span', { style: styles.badgeOk }, 'ok') : h('span', { style: styles.badgeNo }, l.endError || l.status)),
                    )),
                  ),
                ),
              ),
            )
          : null,

        mode === 'self' && selfLogs
          ? h('div', null,
              selfLogs.stat
                ? h('div', { style: styles.kpiGrid },
                    h('div', { style: styles.kpiCard },
                      h('div', { style: styles.kpiLabel }, '统计额度消耗'),
                      h('div', { style: styles.kpiVal }, formatUsd(Number(selfLogs.stat.quota || 0) / 500000)),
                    ),
                    h('div', { style: styles.kpiCard },
                      h('div', { style: styles.kpiLabel }, '统计总 Token'),
                      h('div', { style: styles.kpiVal }, formatTokens(selfLogs.stat.total_tokens || 0)),
                    ),
                    h('div', { style: styles.kpiCard },
                      h('div', { style: styles.kpiLabel }, 'RPM / TPM'),
                      h('div', { style: styles.kpiVal }, `${selfLogs.stat.rpm || 0} / ${formatTokens(selfLogs.stat.tpm || 0)}`),
                    ),
                  )
                : null,
              h('div', { style: styles.tableWrap },
                h('table', { style: styles.table },
                  h('thead', null,
                    h('tr', null,
                      h('th', { style: styles.th }, '时间'),
                      h('th', { style: styles.th }, '令牌'),
                      h('th', { style: styles.th }, '模型 / 分组'),
                      h('th', { style: styles.th }, 'Token (入/出)'),
                      h('th', { style: styles.th }, '消耗'),
                      h('th', { style: styles.th }, '耗时'),
                    ),
                  ),
                  h('tbody', null,
                    (selfLogs.logs?.items || []).map((l) => h('tr', { key: l.id || l.request_id },
                      h('td', { style: styles.td }, l.created_at ? new Date(l.created_at * 1000).toLocaleString() : '-'),
                      h('td', { style: styles.td }, l.token_name || '-'),
                      h('td', { style: styles.td }, l.model_name || '-', l.group ? h('div', { style: { fontSize: '11px', opacity: 0.65 } }, l.group) : null),
                      h('td', { style: styles.td }, `${formatTokens(l.prompt_tokens)} / ${formatTokens(l.completion_tokens)}`),
                      h('td', { style: styles.td }, formatUsd(Number(l.quota || 0) / 500000)),
                      h('td', { style: styles.td }, `${l.use_time || 0}s`),
                    )),
                  ),
                ),
              ),
            )
          : null,
      )
    }

    function AccountBillingTab({ siteUrl, hasAccountAuth, publicInfo, onRequireAuth }) {
      const [profile, setProfile] = useState(null)
      const [billing, setBilling] = useState(null)
      const [redeemKey, setRedeemKey] = useState('')
      const [affQuota, setAffQuota] = useState('')
      const [msg, setMsg] = useState('')
      const [loading, setLoading] = useState(false)

      const load = useCallback(async () => {
        if (!hasAccountAuth) return
        setLoading(true)
        setMsg('')
        try {
          const qs = '?siteUrl=' + encodeURIComponent(siteUrl)
          const [pRes, bRes] = await Promise.all([
            apiFetch('/account/profile' + qs),
            apiFetch('/billing' + qs),
          ])
          setProfile(pRes.profile)
          setBilling(bRes)
        } catch (e) {
          setMsg('加载失败: ' + e.message)
        } finally {
          setLoading(false)
        }
      }, [siteUrl, hasAccountAuth])

      useEffect(() => { load() }, [load])

      if (!hasAccountAuth) {
        return h('div', { style: styles.card },
          h('div', { style: { fontWeight: 600, marginBottom: '6px' } }, '个人中心 / 兑换 / 签到 / 订阅'),
          h('div', { style: { opacity: 0.78, marginBottom: '10px' } }, '需要登录站点账号或配置系统 Access Token (PAT) 后查看个人资产、兑换码充值、签到及订阅套餐。'),
          h('button', { style: styles.btn, onClick: onRequireAuth }, '去登录 / 配置 Access Token'),
        )
      }

      const doRedeem = async () => {
        if (!redeemKey.trim()) return
        try {
          await apiFetch('/billing', { method: 'POST', body: JSON.stringify({ siteUrl, action: 'redeem', key: redeemKey.trim() }) })
          setRedeemKey('')
          setMsg('兑换成功')
          load()
        } catch (e) { setMsg('兑换失败: ' + e.message) }
      }

      const doCheckin = async () => {
        try {
          const res = await apiFetch('/account/checkin', { method: 'POST', body: JSON.stringify({ siteUrl }) })
          setMsg('签到成功: ' + JSON.stringify(res.result))
          load()
        } catch (e) { setMsg('签到失败: ' + e.message) }
      }

      const doAffTransfer = async () => {
        try {
          await apiFetch('/billing', { method: 'POST', body: JSON.stringify({ siteUrl, action: 'aff_transfer', quota: Number(affQuota || 0) * 500000 }) })
          setAffQuota('')
          setMsg('划转成功')
          load()
        } catch (e) { setMsg('划转失败: ' + e.message) }
      }

      const u = profile?.user || {}
      return h('div', null,
        h('div', { style: styles.kpiGrid },
          h('div', { style: styles.kpiCard },
            h('div', { style: styles.kpiLabel }, '账号余额'),
            h('div', { style: styles.kpiVal }, formatUsd(Number(u.quota || 0) / 500000)),
            h('div', { style: styles.kpiHint }, `${u.username || '-'} · 分组 ${u.group || 'default'}`),
          ),
          h('div', { style: styles.kpiCard },
            h('div', { style: styles.kpiLabel }, '历史已用 / 请求数'),
            h('div', { style: styles.kpiVal }, formatUsd(Number(u.used_quota || 0) / 500000)),
            h('div', { style: styles.kpiHint }, `总请求 ${u.request_count || 0} 次`),
          ),
          h('div', { style: styles.kpiCard },
            h('div', { style: styles.kpiLabel }, '邀请返利余额'),
            h('div', { style: styles.kpiVal }, formatUsd(Number(u.aff_quota || 0) / 500000)),
            h('div', { style: styles.kpiHint }, `邀请码: ${profile?.affCode || '-'}`),
          ),
          h('div', { style: styles.kpiCard },
            h('div', { style: styles.kpiLabel }, '在线设备会话'),
            h('div', { style: styles.kpiVal }, String((profile?.sessions || []).length)),
            h('div', { style: styles.kpiHint }, publicInfo?.checkinEnabled ? '站点已开启签到' : '站点当前未开启签到'),
          ),
        ),

        msg ? h('div', { style: styles.card }, msg) : null,

        h('div', { style: styles.card },
          h('div', { style: styles.row },
            h('input', {
              type: 'text',
              placeholder: '输入兑换码 (Redemption Key)…',
              value: redeemKey,
              onChange: (e) => setRedeemKey(e.target.value),
              style: { ...styles.input, flex: '1 1 220px' },
            }),
            h('button', { style: styles.btn, onClick: doRedeem }, '兑换额度'),
            h('input', {
              type: 'number',
              placeholder: '返利划转($)',
              value: affQuota,
              onChange: (e) => setAffQuota(e.target.value),
              style: { ...styles.input, width: '120px' },
            }),
            h('button', { style: styles.btnGhost, onClick: doAffTransfer }, '划转到余额'),
            publicInfo?.checkinEnabled
              ? h('button', { style: styles.btnGhost, onClick: doCheckin }, '每日签到')
              : null,
            h('button', { style: styles.btnGhost, disabled: loading, onClick: load }, loading ? '刷新中…' : '刷新'),
          ),
        ),

        (billing?.subscriptionPlans || []).length > 0
          ? h('div', { style: styles.card },
              h('div', { style: { fontWeight: 600, marginBottom: '8px' } }, `站点订阅套餐 (${billing.subscriptionPlans.length})`),
              h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '8px' } },
                billing.subscriptionPlans.map((p) => h('div', {
                  key: p.id,
                  style: { padding: '10px', borderRadius: '8px', background: 'var(--bg-primary, rgba(0,0,0,0.22))', border: '1px solid var(--border-primary, rgba(255,255,255,0.08))' },
                },
                  h('div', { style: { fontWeight: 600 } }, p.title),
                  h('div', { style: { fontSize: '12px', opacity: 0.8, marginTop: '3px' } }, `分组: ${p.subscription_group || '-'} · 价格: ${p.price_amount} ${p.currency || 'USD'}`),
                )),
              ),
            )
          : null,
      )
    }

    function RecommendTab({ siteUrl, providerId, onSynced }) {
      const [difficulty, setDifficulty] = useState('medium')
      const [minSuccess, setMinSuccess] = useState('80')
      const [maxInputUsd, setMaxInputUsd] = useState('')
      const [onlyAllowed, setOnlyAllowed] = useState(true)
      const [data, setData] = useState(null)
      const [verifyResults, setVerifyResults] = useState({})
      const [syncStatus, setSyncStatus] = useState({})
      const [loading, setLoading] = useState(false)
      const [err, setErr] = useState('')

      const syncOneModel = async (modelName, setAsDefault) => {
        setSyncStatus((prev) => ({ ...prev, [modelName]: { loading: true } }))
        try {
          if (setAsDefault) {
            const res = await apiFetch('/dsh-sync/default-model', {
              method: 'POST',
              body: JSON.stringify({ siteUrl, targetProviderId: providerId, model: modelName, autoSyncIfMissing: true }),
            })
            setSyncStatus((prev) => ({
              ...prev,
              [modelName]: {
                ok: true,
                text: `✓ 已设为默认 (${res.result?.defaultModel?.provider}/${res.result?.defaultModel?.model})`,
              },
            }))
          } else {
            const res = await apiFetch('/dsh-sync/apply', {
              method: 'POST',
              body: JSON.stringify({
                siteUrl,
                targetProviderId: providerId,
                selectionMode: 'explicit',
                models: [modelName],
                mode: 'merge',
              }),
            })
            setSyncStatus((prev) => ({
              ...prev,
              [modelName]: {
                ok: true,
                text: `✓ 已同步至 ${res.result?.providerId} (共${res.result?.totalResultModels}模型)`,
              },
            }))
          }
          onSynced && onSynced()
        } catch (e) {
          setSyncStatus((prev) => ({ ...prev, [modelName]: { ok: false, text: '✗ ' + e.message } }))
        }
      }

      const runVerify = async (modelName) => {
        setVerifyResults((prev) => ({ ...prev, [modelName]: { loading: true } }))
        try {
          const res = await apiFetch('/verify-model', {
            method: 'POST',
            body: JSON.stringify({ siteUrl, providerId, model: modelName, rounds: 2 }),
          })
          setVerifyResults((prev) => ({ ...prev, [modelName]: res.verification }))
        } catch (e) {
          setVerifyResults((prev) => ({ ...prev, [modelName]: { ok: false, warnings: [e.message] } }))
        }
      }

      const run = useCallback(async (forceRefresh = false) => {
        setLoading(true)
        setErr('')
        try {
          const qs = new URLSearchParams({
            siteUrl,
            providerId,
            difficulty,
            minSuccessRate: minSuccess || '80',
            onlyAllowed: String(onlyAllowed),
            limit: '25',
          })
          if (maxInputUsd.trim()) qs.set('maxInputUsd', maxInputUsd.trim())
          if (forceRefresh) qs.set('refresh', '1')
          const res = await apiFetch('/recommend?' + qs.toString())
          setData(res)
        } catch (e) {
          setErr(e.message)
        } finally {
          setLoading(false)
        }
      }, [siteUrl, providerId, difficulty, minSuccess, maxInputUsd, onlyAllowed])

      useEffect(() => { run(false) }, [run])

      return h('div', null,
        h('div', { style: styles.card },
          h('div', { style: { fontWeight: 600, marginBottom: '8px' } },
            '11 路国际官方榜单 + 成本感知 Driver 模型推荐 (LiveBench 2.0 · LMArena · BFCL · SWE-bench · LiveCodeBench · BigCodeBench · Aider · AlpacaEval · EvalPlus · EQ-Bench 4 · OpenRouter)'),
          h('div', { style: styles.row },
            h('select', {
              style: styles.select,
              value: difficulty,
              onChange: (e) => setDifficulty(e.target.value),
            },
              h('option', { value: 'light' }, '轻量任务 (高性价比/高速批处理)'),
              h('option', { value: 'medium' }, '中等任务 (日常编码/多轮工具调用)'),
              h('option', { value: 'heavy' }, '高难度任务 (复杂工程/长程 Driver)'),
              h('option', { value: 'extreme' }, '极限攻坚 (优先最强能力)'),
            ),
            h('input', {
              type: 'number',
              placeholder: '最低成功率%',
              value: minSuccess,
              onChange: (e) => setMinSuccess(e.target.value),
              style: { ...styles.input, width: '115px' },
            }),
            h('input', {
              type: 'number',
              placeholder: '输入上限($/1M)',
              value: maxInputUsd,
              onChange: (e) => setMaxInputUsd(e.target.value),
              style: { ...styles.input, width: '130px' },
            }),
            h('label', { style: { display: 'flex', alignItems: 'center', gap: '4px' } },
              h('input', { type: 'checkbox', checked: onlyAllowed, onChange: (e) => setOnlyAllowed(e.target.checked) }),
              '仅看 Key 有权限',
            ),
            h('button', { style: styles.btn, disabled: loading, onClick: () => run(false) }, loading ? '计算中…' : '重新匹配'),
            h('button', { style: styles.btnGhost, disabled: loading, onClick: () => run(true) }, '强制更新榜单缓存'),
          ),
          data?.benchmarkStats
            ? h('div', { style: { fontSize: '11px', opacity: 0.72, marginTop: '8px' } },
                `官方榜单索引: LiveBench(${data.benchmarkStats.liveBenchKeys || 0}) · LMArena(${data.benchmarkStats.lmArenaKeys || 0}) · BFCL(${data.benchmarkStats.bfclKeys || 0}) · SWE(${data.benchmarkStats.sweBenchKeys || 0}) · LiveCode(${data.benchmarkStats.liveCodeBenchKeys || 0}) · BigCode(${data.benchmarkStats.bigCodeBenchKeys || 0}) · Aider(${data.benchmarkStats.aiderKeys || 0}) · Alpaca(${data.benchmarkStats.alpacaEvalKeys || 0}) · Eval+(${data.benchmarkStats.evalPlusKeys || 0}) · EQ4(${data.benchmarkStats.eqBenchKeys || 0}) · OpenRouter(${data.benchmarkStats.openRouterKeys || 0}) · ${data.benchmarksFromCache ? '本地缓存' : '刚刚实时拉取'} · 候选 ${data.totalCandidates} 个`)
            : null,
        ),

        err ? h('div', { style: { ...styles.card, color: '#f87171' } }, err) : null,

        data?.recommendations?.length
          ? h('div', { style: styles.tableWrap },
              h('table', { style: styles.table },
                h('thead', null,
                  h('tr', null,
                    h('th', { style: styles.th }, '排名 / 综合分'),
                    h('th', { style: styles.th }, '模型名称'),
                    h('th', { style: styles.th }, '国际榜单 / 能力分'),
                    h('th', { style: styles.th }, '最优分组与单价 (/1M)'),
                    h('th', { style: styles.th }, '24h 可用性 / 速度'),
                    h('th', { style: styles.th }, '身份校验 / 一键配置 DSH'),
                  ),
                ),
                h('tbody', null,
                  data.recommendations.map((r, i) => {
                    const bmBadges = []
                    const b = r.benchmarks || {}
                    if (b.liveBenchOverall != null) bmBadges.push(`LiveBench ${b.liveBenchOverall}`)
                    if (b.lmArenaElo != null) bmBadges.push(`Arena ${b.lmArenaElo}`)
                    if (b.bfclAcc != null) bmBadges.push(`BFCL ${b.bfclAcc}%`)
                    if (b.sweVerified != null) bmBadges.push(`SWE ${b.sweVerified}%`)
                    if (b.liveCodePass1 != null) bmBadges.push(`LCB ${b.liveCodePass1}%`)
                    if (b.bigCodeScore != null) bmBadges.push(`BigCode ${b.bigCodeScore}%`)
                    if (b.aiderPolyglot != null) bmBadges.push(`Aider ${b.aiderPolyglot}%`)
                    if (b.alpacaEval != null) bmBadges.push(`Alpaca ${b.alpacaEval}%`)
                    if (b.evalPlus != null) bmBadges.push(`Eval+ ${b.evalPlus}%`)
                    if (b.eqBenchElo != null) bmBadges.push(`EQ ${b.eqBenchElo}`)
                    return h('tr', { key: r.modelName },
                      h('td', { style: styles.td },
                        h('span', { style: i < 3 ? styles.badgeOk : styles.badgeWarn }, `#${i + 1} · ${r.totalScore}`),
                      ),
                      h('td', { style: styles.td },
                        h('div', { style: { fontWeight: 600 } }, r.modelName),
                        h('div', { style: { fontSize: '11px', opacity: 0.68 } },
                          [r.vendorName, r.benchmarks?.contextLength ? `${Math.round(r.benchmarks.contextLength / 1024)}K ctx` : null].filter(Boolean).join(' · ')),
                      ),
                      h('td', { style: styles.td },
                        h('div', { style: { fontWeight: 500 } }, `能力分 ${r.capScore}`),
                        h('div', { style: { fontSize: '11px', opacity: 0.72 } }, bmBadges.length > 0 ? bmBadges.join(' · ') : '基于家族与标签启发评估'),
                      ),
                      h('td', { style: styles.td },
                        h('div', null, `入 ${formatUsd(r.inputPer1MUsd)} · 出 ${formatUsd(r.outputPer1MUsd)}`),
                        h('div', { style: { fontSize: '11px', opacity: 0.68 } }, `分组 ${r.bestGroup} · 成本分 ${r.costScore}`),
                      ),
                      h('td', { style: styles.td },
                        r.successRate != null
                          ? h('div', null,
                              h('span', { style: r.successRate >= 95 ? styles.badgeOk : styles.badgeWarn }, `${r.successRate}%`),
                              h('div', { style: { fontSize: '11px', opacity: 0.7 } }, `${Math.round(r.avgLatencyMs || 0)}ms · ${r.avgTps || 0} tok/s`),
                            )
                          : h('span', { style: { opacity: 0.5 } }, '暂无指标'),
                      ),
                      h('td', { style: styles.td },
                        (() => {
                          const vr = verifyResults[r.modelName]
                          const sr = syncStatus[r.modelName]
                          if (vr?.loading) return h('span', { style: { fontSize: '11px', opacity: 0.7 } }, '校验中…')
                          return h('div', null,
                            h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '4px' } },
                              h('button', {
                                style: { ...styles.btnGhost, padding: '2px 7px', fontSize: '11px' },
                                onClick: () => runVerify(r.modelName),
                              }, '校验身份'),
                              h('button', {
                                style: { ...styles.btnGhost, padding: '2px 7px', fontSize: '11px' },
                                disabled: sr?.loading,
                                onClick: () => syncOneModel(r.modelName, false),
                              }, sr?.loading ? '处理中…' : '同步到DSH'),
                              h('button', {
                                style: { ...styles.btn, padding: '2px 7px', fontSize: '11px' },
                                disabled: sr?.loading,
                                onClick: () => syncOneModel(r.modelName, true),
                              }, '设为默认'),
                            ),
                            sr && !sr.loading
                              ? h('div', { style: { fontSize: '11px', marginTop: '3px', color: sr.ok ? '#34d399' : '#f87171' } }, sr.text)
                              : null,
                            vr
                              ? h('div', { style: { fontSize: '11px', marginTop: '4px', lineHeight: 1.35 } },
                                  h('span', {
                                    style: vr.warnings?.length === 0 ? styles.badgeOk : styles.badgeWarn,
                                  }, vr.warnings?.length === 0 ? `✓ ${vr.identityDigest}` : `⚠ ${vr.identityDigest || '异常'}`),
                                  vr.returnedModels?.length
                                    ? h('div', { style: { opacity: 0.78, marginTop: '2px' } }, '返回: ' + vr.returnedModels.join(','))
                                    : null,
                                  vr.toolSupport?.tested
                                    ? h('div', { style: { opacity: 0.75 } }, 'Tools: ' + (vr.toolSupport.supported ? '✓' : '✗'))
                                    : null,
                                  vr.warnings?.length > 0
                                    ? h('div', { style: { color: '#fbbf24' } }, vr.warnings[0])
                                    : null,
                                )
                              : null,
                          )
                        })(),
                      ),
                    )
                  }),
                ),
              ),
            )
          : null,
      )
    }

    function DshSyncTab({ siteUrl, state, overview, onDone }) {
      const [syncState, setSyncState] = useState(null)
      const [targetProviderId, setTargetProviderId] = useState('')
      const [apiProto, setApiProto] = useState('openai-completions')
      const [baseUrlInput, setBaseUrlInput] = useState('')
      const [apiKeyEnv, setApiKeyEnv] = useState('')
      const [apiKeyOverride, setApiKeyOverride] = useState('')
      const [overwriteCred, setOverwriteCred] = useState(false)
      const [selectionMode, setSelectionMode] = useState('recommended')
      const [difficulty, setDifficulty] = useState('heavy')
      const [groupFilter, setGroupFilter] = useState('')
      const [explicitModels, setExplicitModels] = useState('')
      const [mode, setMode] = useState('merge')
      const [overwriteExisting, setOverwriteExisting] = useState(false)
      const [limit, setLimit] = useState('12')
      const [setDefaultTop, setSetDefaultTop] = useState(false)
      const [preview, setPreview] = useState(null)
      const [busy, setBusy] = useState(false)
      const [msg, setMsg] = useState('')
      const [err, setErr] = useState('')

      // Provision-group state
      const [provGroup, setProvGroup] = useState('')
      const [provCustomId, setProvCustomId] = useState('')
      const [provModels, setProvModels] = useState('')
      const [provSetDef, setProvSetDef] = useState(false)

      // Quick default-model state
      const [defProvider, setDefProvider] = useState('')
      const [defModel, setDefModel] = useState('')
      const [defEffort, setDefEffort] = useState('')
      const [setTitleModel, setSetTitleModel] = useState(false)
      const [setCommitModel, setSetCommitModel] = useState(false)

      const loadSyncState = useCallback(async () => {
        try {
          const res = await apiFetch('/dsh-sync/state')
          setSyncState(res.syncState)
          if (res.syncState?.defaultModel) {
            setDefProvider((p) => p || res.syncState.defaultModel.provider || '')
            setDefModel((m) => m || res.syncState.defaultModel.model || '')
            setDefEffort((e) => e || res.syncState.defaultModel.reasoningEffort || '')
          }
        } catch (e) {
          setErr(e.message)
        }
      }, [])

      useEffect(() => { loadSyncState() }, [loadSyncState])

      useEffect(() => {
        const matched = state?.target?.matchedProvider
        if (matched?.id) {
          setTargetProviderId((cur) => cur || matched.id)
          setBaseUrlInput((cur) => cur || matched.baseURL || '')
          setApiKeyEnv((cur) => cur || matched.apiKeyEnv || '')
        } else if (siteUrl) {
          try {
            const slug = new URL(siteUrl.includes('://') ? siteUrl : 'https://' + siteUrl).hostname.replace(/\./g, '-')
            setTargetProviderId((cur) => cur || slug)
          } catch {}
        }
      }, [state, siteUrl])

      const buildPayload = () => ({
        siteUrl,
        providerId: targetProviderId.trim() || undefined,
        api: apiProto,
        baseURL: baseUrlInput.trim() || undefined,
        apiKeyEnv: apiKeyEnv.trim() || undefined,
        apiKey: apiKeyOverride.trim() || undefined,
        overwriteCredential: overwriteCred,
        selectionMode,
        difficulty,
        group: groupFilter,
        models: explicitModels.split(',').map((s) => s.trim()).filter(Boolean),
        mode,
        overwriteExisting,
        limit: Number(limit) || 12,
        setDefaultModel: setDefaultTop,
      })

      const runPreview = async () => {
        setBusy(true); setErr(''); setMsg('')
        try {
          const res = await apiFetch('/dsh-sync/preview', {
            method: 'POST',
            body: JSON.stringify(buildPayload()),
          })
          setPreview(res.preview)
        } catch (e) { setErr(e.message) } finally { setBusy(false) }
      }

      const runApply = async () => {
        setBusy(true); setErr(''); setMsg('')
        try {
          const res = await apiFetch('/dsh-sync/apply', {
            method: 'POST',
            body: JSON.stringify(buildPayload()),
          })
          setSyncState(res.syncState)
          setPreview(null)
          setApiKeyOverride('')
          const r = res.result
          setMsg(`✓ 已热写入 DSH Provider "${r.providerId}"（新增 ${r.addedCount} · 更新 ${r.updatedCount} · 保留 ${r.keptCount} · 移除 ${r.removedCount}，共 ${r.totalResultModels} 个模型）${r.credentialWritten ? '，凭证已写入 .credentials.yaml' : ''}`)
          onDone && onDone()
        } catch (e) { setErr(e.message) } finally { setBusy(false) }
      }

      const runSetDefault = async () => {
        if (!defModel.trim()) { setErr('请填写要设为默认的模型 ID'); return }
        setBusy(true); setErr(''); setMsg('')
        try {
          const res = await apiFetch('/dsh-sync/default-model', {
            method: 'POST',
            body: JSON.stringify({
              siteUrl,
              providerId: defProvider.trim() || targetProviderId.trim() || undefined,
              model: defModel.trim(),
              reasoningEffort: defEffort.trim() || undefined,
              autoSyncIfMissing: true,
              setTitleModel,
              setCommitModel,
            }),
          })
          setSyncState(res.syncState)
          const dm = res.result?.defaultModel
          setMsg(`✓ DSH 默认模型已热切换为 ${dm?.provider}/${dm?.model}${dm?.reasoningEffort ? ' (' + dm.reasoningEffort + ')' : ''}`)
          onDone && onDone()
        } catch (e) { setErr(e.message) } finally { setBusy(false) }
      }

      const runProvisionGroup = async () => {
        if (!provGroup) { setErr('请先选择一个分组'); return }
        setBusy(true); setErr(''); setMsg('')
        try {
          const res = await apiFetch('/dsh-sync/provision-group', {
            method: 'POST',
            body: JSON.stringify({
              siteUrl,
              group: provGroup,
              providerId: provCustomId.trim() || undefined,
              models: provModels.split(',').map((s) => s.trim()).filter(Boolean),
              setDefaultModel: provSetDef,
            }),
          })
          setSyncState(res.syncState)
          const r = res.result
          setMsg(`✓ 已为分组「${r.group}」创建令牌 ${r.tokenName || ''} 并注册 DSH Provider "${r.providerId}"（共 ${r.totalResultModels} 个模型，凭证 ${r.apiKeyEnv} 已托管）`)
          onDone && onDone()
        } catch (e) { setErr(e.message) } finally { setBusy(false) }
      }

      return h('div', null,
        h('div', { style: styles.kpiGrid },
          h('div', { style: styles.kpiCard },
            h('div', { style: styles.kpiLabel }, 'DSH 当前默认 Driver 模型'),
            h('div', { style: { ...styles.kpiVal, fontSize: '15px', wordBreak: 'break-all' } },
              syncState?.defaultModel ? `${syncState.defaultModel.provider}/${syncState.defaultModel.model}` : '未获取'),
            h('div', { style: styles.kpiHint }, `思考强度: ${syncState?.defaultModel?.reasoningEffort || '默认'} · 热生效`),
          ),
          h('div', { style: styles.kpiCard },
            h('div', { style: styles.kpiLabel }, '已配置的 llm-pi-ai Providers'),
            h('div', { style: styles.kpiVal }, String(syncState?.providers?.length ?? '-')),
            h('div', { style: styles.kpiHint }, (syncState?.providers || []).map((p) => `${p.id}(${p.modelCount})`).join(', ') || '-'),
          ),
          h('div', { style: styles.kpiCard },
            h('div', { style: styles.kpiLabel }, '辅助插件模型'),
            h('div', { style: { fontSize: '12px', fontWeight: 500, marginTop: '4px' } },
              `标题: ${syncState?.auxiliaryModels?.sessionTitle ? syncState.auxiliaryModels.sessionTitle.model : '未配置'}`),
            h('div', { style: styles.kpiHint },
              `Git Commit: ${syncState?.auxiliaryModels?.gitCommit?.commitModel || '跟随会话'}`),
          ),
        ),

        err ? h('div', { style: { ...styles.card, color: '#f87171', borderColor: 'rgba(239,68,68,0.4)' } }, err) : null,
        msg ? h('div', { style: { ...styles.card, color: '#34d399', borderColor: 'rgba(16,185,129,0.4)' } }, msg) : null,

        h('div', { style: styles.card },
          h('div', { style: { fontWeight: 600, marginBottom: '8px' } }, '1. 一键同步 / 注册站点模型到 DSH (自动补全上下文、输出上限、视觉模态与思考档位)'),
          h('div', { style: { ...styles.row, marginBottom: '8px' } },
            h('input', { style: { ...styles.input, width: '165px' }, placeholder: 'Provider ID (如 s3ai-auto)', value: targetProviderId, onChange: (e) => setTargetProviderId(e.target.value) }),
            h('select', { style: styles.select, value: apiProto, onChange: (e) => setApiProto(e.target.value) },
              h('option', { value: 'openai-completions' }, 'openai-completions'),
              h('option', { value: 'openai-responses' }, 'openai-responses'),
              h('option', { value: 'anthropic-messages' }, 'anthropic-messages'),
              h('option', { value: 'google-generative-ai' }, 'google-generative-ai'),
            ),
            h('input', { style: { ...styles.input, flex: '1 1 220px' }, placeholder: 'Base URL (留空自动按站点与协议推导)', value: baseUrlInput, onChange: (e) => setBaseUrlInput(e.target.value) }),
            h('input', { style: { ...styles.input, width: '175px' }, placeholder: '凭证变量名 (如 S3AI_AUTO_API_KEY)', value: apiKeyEnv, onChange: (e) => setApiKeyEnv(e.target.value) }),
          ),
          h('div', { style: { ...styles.row, marginBottom: '8px' } },
            h('select', { style: styles.select, value: selectionMode, onChange: (e) => setSelectionMode(e.target.value) },
              h('option', { value: 'recommended' }, '按 11 路榜单+成本智能筛选'),
              h('option', { value: 'allowed' }, '按当前 Key 可用对话模型'),
              h('option', { value: 'explicit' }, '手动指定模型列表'),
            ),
            selectionMode === 'recommended'
              ? h('select', { style: styles.select, value: difficulty, onChange: (e) => setDifficulty(e.target.value) },
                  h('option', { value: 'light' }, '轻量任务'),
                  h('option', { value: 'medium' }, '中等任务'),
                  h('option', { value: 'heavy' }, '高难度任务'),
                  h('option', { value: 'extreme' }, '极限攻坚'),
                )
              : null,
            h('select', { style: styles.select, value: groupFilter, onChange: (e) => setGroupFilter(e.target.value) },
              h('option', { value: '' }, '不限分组'),
              ...(overview?.groups || []).map((g) => h('option', { key: g.name, value: g.name }, `${g.name} (${g.ratio}x)`)),
            ),
            selectionMode === 'explicit'
              ? h('input', { style: { ...styles.input, flex: '1 1 260px' }, placeholder: '逗号分隔模型 ID，如 gpt-6.2-sol,deepseek-v4-pro', value: explicitModels, onChange: (e) => setExplicitModels(e.target.value) })
              : h('input', { type: 'number', style: { ...styles.input, width: '90px' }, placeholder: '数量上限', value: limit, onChange: (e) => setLimit(e.target.value) }),
            h('select', { style: styles.select, value: mode, onChange: (e) => setMode(e.target.value) },
              h('option', { value: 'merge' }, '增量合并 (保留已有模型)'),
              h('option', { value: 'replace' }, '全量替换 (覆盖列表)'),
            ),
          ),
          h('div', { style: { ...styles.row, marginBottom: '10px' } },
            h('input', { type: 'password', style: { ...styles.input, flex: '1 1 220px' }, placeholder: '可选：补充/覆盖写入 .credentials.yaml 的 API Key', value: apiKeyOverride, onChange: (e) => setApiKeyOverride(e.target.value) }),
            h('label', { style: { display: 'flex', alignItems: 'center', gap: '4px' } },
              h('input', { type: 'checkbox', checked: overwriteCred, onChange: (e) => setOverwriteCred(e.target.checked) }),
              '覆盖已有凭证',
            ),
            h('label', { style: { display: 'flex', alignItems: 'center', gap: '4px' } },
              h('input', { type: 'checkbox', checked: overwriteExisting, onChange: (e) => setOverwriteExisting(e.target.checked) }),
              '刷新已有模型元数据',
            ),
            h('label', { style: { display: 'flex', alignItems: 'center', gap: '4px' } },
              h('input', { type: 'checkbox', checked: setDefaultTop, onChange: (e) => setSetDefaultTop(e.target.checked) }),
              '同步后设首项为默认',
            ),
          ),
          h('div', { style: styles.row },
            h('button', { style: styles.btnGhost, disabled: busy, onClick: runPreview }, busy ? '计算中…' : '预览变更 (Diff)'),
            h('button', { style: styles.btn, disabled: busy, onClick: runApply }, busy ? '写入中…' : '确认写入 DSH (热生效)'),
          ),
          preview
            ? h('div', { style: { marginTop: '10px', padding: '10px 12px', borderRadius: '8px', background: 'var(--bg-primary, rgba(0,0,0,0.22))', fontSize: '12px' } },
                h('div', { style: { fontWeight: 600, marginBottom: '4px' } },
                  `变更预览 · ${preview.providerId} (${preview.isNewProvider ? '新建 Provider' : '更新已有 Provider'}) · ${preview.api} · ${preview.baseURL}`),
                h('div', { style: { opacity: 0.8, marginBottom: '6px' } },
                  `凭证 ${preview.apiKeyEnv} (${preview.credentialAction}) · 新增 ${preview.addedModels.length} · 更新 ${preview.updatedModels.length} · 保留 ${preview.keptModels.length} · 移除 ${preview.removedModels.length} · 结果共 ${preview.totalResultModels} 个模型 (models.dev 索引 ${preview.modelsDevCount} 条)`),
                preview.addedModels.length > 0
                  ? h('div', { style: { marginTop: '4px' } },
                      h('div', { style: { color: '#34d399', fontWeight: 500 } }, '新增模型明细:'),
                      preview.addedModels.map((m) => h('div', { key: m.id, style: { opacity: 0.85 } },
                        `+ ${m.id} | ctx ${Math.round(m.after.contextWindow / 1024)}K · out ${Math.round(m.after.maxTokens / 1024)}K · [${m.after.input.join(',')}] · 思考:${m.after.reasoningEfforts ? Object.keys(m.after.reasoningEfforts).join('/') : '无'} (${m.metaSource})`)),
                    )
                  : null,
                preview.updatedModels.length > 0
                  ? h('div', { style: { marginTop: '4px', color: '#fbbf24' } },
                      '更新元数据: ' + preview.updatedModels.map((m) => m.id).join(', '))
                  : null,
                preview.removedModels.length > 0
                  ? h('div', { style: { marginTop: '4px', color: '#f87171' } },
                      '将移除: ' + preview.removedModels.map((m) => m.id).join(', '))
                  : null,
              )
            : null,
        ),

        h('div', { style: styles.card },
          h('div', { style: { fontWeight: 600, marginBottom: '8px' } }, '2. 一键切换 DSH 默认模型（支持自动补录缺失模型与同步辅助插件）'),
          h('div', { style: { ...styles.row, marginBottom: '8px' } },
            h('input', { style: { ...styles.input, width: '160px' }, placeholder: 'Provider ID', value: defProvider, onChange: (e) => setDefProvider(e.target.value) }),
            h('input', { style: { ...styles.input, flex: '1 1 220px' }, placeholder: '模型 ID (如 deepseek-v4-pro)', value: defModel, onChange: (e) => setDefModel(e.target.value) }),
            h('select', { style: styles.select, value: defEffort, onChange: (e) => setDefEffort(e.target.value) },
              h('option', { value: '' }, '自动选择思考强度'),
              h('option', { value: 'low' }, 'low'),
              h('option', { value: 'medium' }, 'medium'),
              h('option', { value: 'high' }, 'high'),
              h('option', { value: 'xhigh' }, 'xhigh'),
              h('option', { value: 'max' }, 'max'),
            ),
            h('label', { style: { display: 'flex', alignItems: 'center', gap: '4px' } },
              h('input', { type: 'checkbox', checked: setTitleModel, onChange: (e) => setSetTitleModel(e.target.checked) }),
              '同时设为标题模型',
            ),
            h('label', { style: { display: 'flex', alignItems: 'center', gap: '4px' } },
              h('input', { type: 'checkbox', checked: setCommitModel, onChange: (e) => setSetCommitModel(e.target.checked) }),
              '同时设为 Git Commit 模型',
            ),
            h('button', { style: styles.btn, disabled: busy, onClick: runSetDefault }, '立即切换默认模型'),
          ),
        ),

        h('div', { style: styles.card },
          h('div', { style: { fontWeight: 600, marginBottom: '6px' } }, '3. 按最省钱分组一键建专属令牌 + 注册 DSH Provider 路由'),
          h('div', { style: { fontSize: '12px', opacity: 0.72, marginBottom: '8px' } },
            '适合把某个低倍率/特价分组（如 Codex (Special Offer)、CNCheap2、ClaudeKiro）直接隔离成独立的 DSH Provider 路由。需当前站点已登录账号 (PAT/账密)。'),
          h('div', { style: styles.row },
            h('select', { style: styles.select, value: provGroup, onChange: (e) => setProvGroup(e.target.value) },
              h('option', { value: '' }, '选择目标分组…'),
              ...(overview?.groups || []).map((g) => h('option', { key: g.name, value: g.name }, `${g.name} (${g.ratio}x)`)),
            ),
            h('input', { style: { ...styles.input, width: '175px' }, placeholder: '自定义 Provider ID (可选)', value: provCustomId, onChange: (e) => setProvCustomId(e.target.value) }),
            h('input', { style: { ...styles.input, flex: '1 1 220px' }, placeholder: '可选：限定同步的模型 (逗号分隔，留空自动拉该分组)', value: provModels, onChange: (e) => setProvModels(e.target.value) }),
            h('label', { style: { display: 'flex', alignItems: 'center', gap: '4px' } },
              h('input', { type: 'checkbox', checked: provSetDef, onChange: (e) => setProvSetDef(e.target.checked) }),
              '顺便设为默认',
            ),
            h('button', { style: styles.btn, disabled: busy || !state?.target?.hasAccessToken, onClick: runProvisionGroup }, '一键建 Key 并写入 DSH'),
          ),
        ),

        syncState?.providers?.length
          ? h('div', { style: styles.tableWrap },
              h('table', { style: styles.table },
                h('thead', null,
                  h('tr', null,
                    h('th', { style: styles.th }, 'Provider ID'),
                    h('th', { style: styles.th }, '协议 / Base URL'),
                    h('th', { style: styles.th }, '凭证变量 (.credentials.yaml)'),
                    h('th', { style: styles.th }, '模型数'),
                    h('th', { style: styles.th }, '已配置模型预览'),
                  ),
                ),
                h('tbody', null,
                  syncState.providers.map((p) => h('tr', { key: p.id },
                    h('td', { style: { ...styles.td, fontWeight: 600 } }, p.id),
                    h('td', { style: styles.td },
                      h('div', null, p.api),
                      h('div', { style: { fontSize: '11px', opacity: 0.7 } }, p.baseURL || '-'),
                    ),
                    h('td', { style: styles.td },
                      p.apiKeyEnv
                        ? h('span', { style: p.credentialConfigured ? styles.badgeOk : styles.badgeWarn },
                            `${p.apiKeyEnv}${p.credentialConfigured ? (p.credentialMasked ? ' (' + p.credentialMasked + ')' : ' ✓') : ' (未配置)'}`)
                        : h('span', { style: { opacity: 0.5 } }, '-'),
                    ),
                    h('td', { style: styles.td }, String(p.modelCount)),
                    h('td', { style: { ...styles.td, fontSize: '11px', opacity: 0.8 } },
                      p.modelIds.slice(0, 8).join(', ') + (p.modelIds.length > 8 ? ` …(+${p.modelIds.length - 8})` : '')),
                  )),
                ),
              ),
            )
          : null,
      )
    }

    function PublicInfoTab({ publicInfo, onRefresh }) {
      if (!publicInfo) return h('div', { style: styles.card }, '正在加载站点公开信息…')
      return h('div', null,
        h('div', { style: styles.kpiGrid },
          h('div', { style: styles.kpiCard },
            h('div', { style: styles.kpiLabel }, '站点系统'),
            h('div', { style: styles.kpiVal }, publicInfo.systemName || 'new-api'),
            h('div', { style: styles.kpiHint }, `版本 ${publicInfo.version || '-'}`),
          ),
          h('div', { style: styles.kpiCard },
            h('div', { style: styles.kpiLabel }, '全站实时负载'),
            h('div', { style: styles.kpiVal }, publicInfo.traffic ? `${publicInfo.traffic.rpm} RPM` : '-'),
            h('div', { style: styles.kpiHint }, publicInfo.traffic ? `${formatTokens(publicInfo.traffic.tpm)} TPM` : '-'),
          ),
          h('div', { style: styles.kpiCard },
            h('div', { style: styles.kpiLabel }, 'Uptime 监控项'),
            h('div', { style: styles.kpiVal }, String(publicInfo.uptime?.length || 0)),
            h('div', { style: styles.kpiHint }, '来自 /api/uptime/status'),
          ),
          h('div', { style: styles.kpiCard },
            h('div', { style: styles.kpiLabel }, '公告数'),
            h('div', { style: styles.kpiVal }, String(publicInfo.announcements?.length || 0)),
            h('div', { style: styles.kpiHint }, h('button', { style: { ...styles.btnGhost, padding: '2px 7px', fontSize: '11px' }, onClick: onRefresh }, '刷新')),
          ),
        ),

        (publicInfo.announcements || []).length > 0
          ? h('div', { style: styles.card },
              h('div', { style: { fontWeight: 600, marginBottom: '8px' } }, '站点公告 (/api/status)'),
              publicInfo.announcements.map((a) => h('div', {
                key: a.id || a.publishDate,
                style: { padding: '8px 10px', marginBottom: '6px', borderRadius: '8px', background: 'var(--bg-primary, rgba(0,0,0,0.22))', whiteSpace: 'pre-wrap', fontSize: '12px' },
              }, a.content)),
            )
          : null,

        (publicInfo.uptime || []).length > 0
          ? h('div', { style: styles.card },
              h('div', { style: { fontWeight: 600, marginBottom: '8px' } }, '服务监控 (/api/uptime/status)'),
              publicInfo.uptime.map((cat) => h('div', { key: cat.categoryName, style: { marginBottom: '8px' } },
                h('div', { style: { fontSize: '12px', fontWeight: 600, marginBottom: '4px' } }, cat.categoryName),
                h('div', { style: styles.row },
                  (cat.monitors || []).map((m) => h('span', {
                    key: m.name,
                    style: m.status === 1 ? styles.badgeOk : styles.badgeNo,
                  }, `${m.name} (${(Number(m.uptime || 0) * 100).toFixed(1)}%)`)),
                ),
              )),
            )
          : null,

        publicInfo.userRankings?.by_quota?.length
          ? h('div', { style: styles.card },
              h('div', { style: { fontWeight: 600, marginBottom: '8px' } }, `用户消耗排行榜 (${publicInfo.userRankings.period || 'week'})`),
              h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '8px' } },
                publicInfo.userRankings.by_quota.slice(0, 12).map((u) => h('div', {
                  key: u.rank + ':' + u.username,
                  style: { padding: '8px 10px', borderRadius: '8px', background: 'var(--bg-primary, rgba(0,0,0,0.22))' },
                },
                  h('div', { style: { fontWeight: 600 } }, `#${u.rank} ${u.display_name || u.username}`),
                  h('div', { style: { fontSize: '11px', opacity: 0.75 } }, `消耗 ${formatUsd(Number(u.total_quota || 0) / 500000)} · ${u.top_group || '-'}`),
                )),
              ),
            )
          : null,
      )
    }

    function Dashboard() {
      const [activeTab, setActiveTab] = useState('pricing')
      const [state, setState] = useState(null)
      const [overview, setOverview] = useState(null)
      const [publicInfo, setPublicInfo] = useState(null)
      const [urlInput, setUrlInput] = useState('')
      const [providerId, setProviderId] = useState('auto')
      const [selectedGroup, setSelectedGroup] = useState('')
      const [search, setSearch] = useState('')
      const [onlyAllowed, setOnlyAllowed] = useState(false)
      const [sortBy, setSortBy] = useState('requests_rank')
      const [showRankings, setShowRankings] = useState(false)
      const [probeResults, setProbeResults] = useState({})
      const [showAuthPanel, setShowAuthPanel] = useState(false)
      const [loading, setLoading] = useState(false)
      const [error, setError] = useState('')

      const loadAll = useCallback(async (overrideUrl, overrideProvider) => {
        setLoading(true)
        setError('')
        try {
          const st = await apiFetch('/state')
          setState(st)
          const targetUrl = overrideUrl || st.target?.siteUrl || st.config?.activeSiteUrl || 'https://s3.ink'
          const targetProv = overrideProvider ?? st.config?.activeProviderId ?? 'auto'
          setUrlInput(targetUrl)
          setProviderId(targetProv)

          const qs = new URLSearchParams()
          if (targetUrl) qs.set('siteUrl', targetUrl)
          if (targetProv) qs.set('providerId', targetProv)
          if (selectedGroup) qs.set('group', selectedGroup)
          const [ov, pub] = await Promise.all([
            apiFetch('/overview?' + qs.toString()),
            apiFetch('/public-info?siteUrl=' + encodeURIComponent(targetUrl)).catch(() => null),
          ])
          setOverview(ov.overview)
          if (pub?.info) setPublicInfo(pub.info)
        } catch (err) {
          setError(err.message)
        } finally {
          setLoading(false)
        }
      }, [selectedGroup])

      useEffect(() => { loadAll() }, [])

      const applySiteChange = async (newUrl, newProviderId) => {
        setLoading(true)
        setError('')
        try {
          await apiFetch('/config', {
            method: 'POST',
            body: JSON.stringify({ activeSiteUrl: newUrl, activeProviderId: newProviderId }),
          })
          await loadAll(newUrl, newProviderId)
        } catch (err) {
          setError(err.message)
          setLoading(false)
        }
      }

      const handleProviderPick = async (val) => {
        setProviderId(val)
        const found = (state?.providers || []).find((p) => p.id === val)
        if (found) {
          setUrlInput(found.siteUrl)
          await applySiteChange(found.siteUrl, val)
        } else {
          await applySiteChange(urlInput, val)
        }
      }

      const runProbe = async (modelName) => {
        setProbeResults((prev) => ({ ...prev, [modelName]: { loading: true } }))
        try {
          const res = await apiFetch('/probe', {
            method: 'POST',
            body: JSON.stringify({ siteUrl: urlInput, providerId, model: modelName }),
          })
          setProbeResults((prev) => ({ ...prev, [modelName]: res.result }))
        } catch (err) {
          setProbeResults((prev) => ({ ...prev, [modelName]: { ok: false, error: err.message } }))
        }
      }

      const filteredModels = useMemo(() => {
        if (!overview?.models) return []
        let list = overview.models
        if (selectedGroup) list = list.filter((m) => m.enableGroups.includes(selectedGroup))
        if (onlyAllowed && overview.keyModelsLoaded) list = list.filter((m) => m.keyAllowed === true)
        if (search.trim()) {
          const kw = search.trim().toLowerCase()
          list = list.filter((m) =>
            m.modelName.toLowerCase().includes(kw)
            || (m.vendorName || '').toLowerCase().includes(kw)
            || m.tags.some((t) => t.toLowerCase().includes(kw)),
          )
        }
        const withGroupPrice = list.map((m) => ({
          ...m,
          activePrice: selectedGroup && m.groupPrices?.[selectedGroup] ? m.groupPrices[selectedGroup] : m.price,
        }))
        const pVal = (m) => m.activePrice?.quotaType === 'per_call'
          ? (m.activePrice.perCallUsd ?? 1e9)
          : (m.activePrice?.inputPer1MUsd ?? 1e9)
        const rankOrInf = (v) => (typeof v === 'number' && v > 0 ? v : 1e9)
        if (sortBy === 'requests_rank') withGroupPrice.sort((a, b) => rankOrInf(a.usage?.requestsRank) - rankOrInf(b.usage?.requestsRank))
        else if (sortBy === 'tokens_rank') withGroupPrice.sort((a, b) => rankOrInf(a.usage?.tokensRank) - rankOrInf(b.usage?.tokensRank))
        else if (sortBy === 'share_desc') withGroupPrice.sort((a, b) => (b.usage?.share ?? -1) - (a.usage?.share ?? -1) || rankOrInf(a.usage?.tokensRank) - rankOrInf(b.usage?.tokensRank))
        else if (sortBy === 'recommended_rank') withGroupPrice.sort((a, b) => rankOrInf(a.usage?.recommendedRank) - rankOrInf(b.usage?.recommendedRank))
        else if (sortBy === 'success_desc') withGroupPrice.sort((a, b) => (b.perf?.successRate ?? -1) - (a.perf?.successRate ?? -1))
        else if (sortBy === 'tps_desc') withGroupPrice.sort((a, b) => (b.perf?.avgTps ?? -1) - (a.perf?.avgTps ?? -1))
        else if (sortBy === 'latency_asc') withGroupPrice.sort((a, b) => (a.perf?.avgLatencyMs ?? 1e9) - (b.perf?.avgLatencyMs ?? 1e9))
        else if (sortBy === 'price_asc') withGroupPrice.sort((a, b) => pVal(a) - pVal(b))
        else if (sortBy === 'price_desc') withGroupPrice.sort((a, b) => ((pVal(b) >= 1e9 ? -1 : pVal(b)) - (pVal(a) >= 1e9 ? -1 : pVal(a))))
        else if (sortBy === 'name_asc') withGroupPrice.sort((a, b) => a.modelName.localeCompare(b.modelName))
        return withGroupPrice
      }, [overview, selectedGroup, onlyAllowed, search, sortBy])

      const exportJson = () => {
        if (!overview) return
        const blob = new Blob([JSON.stringify({
          siteUrl: overview.siteUrl,
          fetchedAt: overview.fetchedAt,
          balance: overview.balance,
          groups: overview.groups,
          models: filteredModels,
        }, null, 2)], { type: 'application/json' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `newapi-pricing-${Date.now()}.json`
        a.click()
        URL.revokeObjectURL(url)
      }

      const keyBal = overview?.balance?.keyBalance
      const tokenUsage = overview?.balance?.tokenUsage
      const accBal = overview?.balance?.accountBalance
      const hasAccountAuth = Boolean(state?.target?.hasAccessToken)

      const keyBadge = overview?.keySource?.startsWith('dsh-provider:')
        ? h('span', { style: styles.badgeOk }, `复用 DSH Key: ${overview.keySource.replace('dsh-provider:', '')} (${overview.keyPreview})`)
        : overview?.keySource && overview.keySource !== 'none'
          ? h('span', { style: styles.badgeOk }, `${overview.keySource} (${overview.keyPreview})`)
          : h('span', { style: styles.badgeWarn }, '未检测到 API Key')

      const accBadge = hasAccountAuth
        ? h('span', { style: styles.badgeOk }, `已登录: ${state?.target?.username || accBal?.username || 'Account'}`)
        : h('span', { style: styles.badgeWarn }, '未登录账号')

      return h('div', { style: styles.scrollHost }, h('div', { style: styles.page },
        h('div', { style: styles.header },
          h('div', null,
            h('h2', { style: styles.title }, `${publicInfo?.systemName || 'New-API'} 全功能控制台`),
            h('p', { style: styles.sub }, '自动复用 DSH Key · 随时切换站点 URL · 定价/可用性/使用率/日志/令牌管理/账号登录与兑换一站式集成'),
          ),
          h('div', { style: styles.row },
            keyBadge,
            accBadge,
            h('button', { style: styles.btnGhost, onClick: () => setShowAuthPanel((v) => !v) },
              showAuthPanel ? '收起登录/凭证' : '登录 / 管理凭证'),
            h('button', { style: styles.btn, disabled: loading, onClick: () => loadAll(urlInput, providerId) },
              loading ? '刷新中…' : '全局刷新'),
          ),
        ),

        h('div', { style: styles.card },
          h('div', { style: styles.row },
            h('span', { style: { fontWeight: 500 } }, 'DSH Provider:'),
            h('select', {
              style: styles.select,
              value: providerId,
              onChange: (e) => handleProviderPick(e.target.value),
            },
              h('option', { value: 'auto' }, '自动匹配当前站点'),
              ...(state?.providers || []).map((p) => h('option', { key: p.id, value: p.id },
                `${p.id} (${p.siteUrl})${p.hasKey ? ' ✓有Key' : ' (无Key)'}`)),
              h('option', { value: '__custom__' }, '自定义 URL'),
            ),
            h('span', { style: { fontWeight: 500, marginLeft: '6px' } }, '中转站 URL:'),
            h('input', {
              type: 'text',
              value: urlInput,
              onChange: (e) => setUrlInput(e.target.value),
              onKeyDown: (e) => { if (e.key === 'Enter') applySiteChange(urlInput, '__custom__') },
              placeholder: 'https://s3.ink',
              style: { ...styles.input, flex: '1 1 240px' },
            }),
            h('button', {
              style: styles.btn,
              disabled: loading,
              onClick: () => applySiteChange(urlInput, providerId === 'auto' ? 'auto' : '__custom__'),
            }, '切换并拉取'),
          ),
        ),

        showAuthPanel
          ? h(AuthPanel, {
              siteUrl: urlInput || 'https://s3.ink',
              state,
              publicInfo,
              onDone: () => loadAll(urlInput, providerId),
            })
          : null,

        h('div', { style: styles.tabs },
          h('button', { style: styles.tabBtn(activeTab === 'pricing'), onClick: () => setActiveTab('pricing') }, '模型定价与可用性'),
          h('button', { style: styles.tabBtn(activeTab === 'recommend'), onClick: () => setActiveTab('recommend') }, '智能选型 (榜单+成本)'),
          h('button', { style: styles.tabBtn(activeTab === 'dshsync'), onClick: () => setActiveTab('dshsync') }, 'DSH 自动配置'),
          h('button', { style: styles.tabBtn(activeTab === 'logs'), onClick: () => setActiveTab('logs') }, '调用日志与看板'),
          h('button', { style: styles.tabBtn(activeTab === 'tokens'), onClick: () => setActiveTab('tokens') }, '令牌管理 (API Keys)'),
          h('button', { style: styles.tabBtn(activeTab === 'billing'), onClick: () => setActiveTab('billing') }, '个人中心 / 兑换 / 订阅'),
          h('button', { style: styles.tabBtn(activeTab === 'public'), onClick: () => setActiveTab('public') }, '站点公告与监控'),
        ),

        error ? h('div', { style: { ...styles.card, borderColor: 'rgba(239,68,68,0.4)', color: '#f87171' } }, error) : null,

        activeTab === 'pricing' && overview ? h('div', null,
          h('div', { style: styles.kpiGrid },
            h('div', { style: styles.kpiCard },
              h('div', { style: styles.kpiLabel }, tokenUsage?.unlimitedQuota ? 'Key 状态 (无限额度)' : 'Key 剩余额度'),
              h('div', { style: styles.kpiVal }, tokenUsage?.unlimitedQuota
                ? (tokenUsage.userQuota ? formatUsd(tokenUsage.userQuota.remainUsd) : '无限')
                : (keyBal ? formatUsd(keyBal.remainUsd) : '-')),
              h('div', { style: styles.kpiHint }, tokenUsage
                ? `令牌「${tokenUsage.name || '-'}」 · 令牌已用 ${formatUsd(tokenUsage.totalUsedUsd)}${tokenUsage.userQuota ? ` · 账号已用 ${formatUsd(tokenUsage.userQuota.usedUsd)}` : ''}`
                : (keyBal ? `已用 ${formatUsd(keyBal.usedUsd)} / 总额 ${formatUsd(keyBal.totalUsd)}` : '需有效 API Key')),
            ),
            h('div', { style: styles.kpiCard },
              h('div', { style: styles.kpiLabel }, 'Key 有权限模型'),
              h('div', { style: styles.kpiVal }, overview.keyModelsLoaded
                ? `${overview.allowedModelCount} / ${overview.models.length}`
                : `- / ${overview.models.length}`),
              h('div', { style: styles.kpiHint }, `站点: ${overview.siteUrl}`),
            ),
            h('div', { style: styles.kpiCard },
              h('div', { style: styles.kpiLabel }, '全站 24h 可用性'),
              h('div', { style: styles.kpiVal }, overview.summary?.success_rate != null ? `${overview.summary.success_rate}%` : '-'),
              h('div', { style: styles.kpiHint }, overview.summary
                ? `平均延迟 ${Math.round(overview.summary.avg_latency_ms || 0)}ms · ${overview.summary.avg_tps || 0} tok/s`
                : '暂无指标'),
            ),
            accBal ? h('div', { style: styles.kpiCard },
              h('div', { style: styles.kpiLabel }, `账号余额 (${accBal.username})`),
              h('div', { style: styles.kpiVal }, formatUsd(accBal.remainUsdEst)),
              h('div', { style: styles.kpiHint }, `分组: ${accBal.group} · 已用 ${formatUsd(accBal.usedUsdEst)}`),
            ) : h('div', { style: styles.kpiCard },
              h('div', { style: styles.kpiLabel }, '可见分组数'),
              h('div', { style: styles.kpiVal }, String(overview.groups.length)),
              h('div', { style: styles.kpiHint }, overview.groups.slice(0, 4).map((g) => g.name).join(', ') || '-'),
            ),
          ),

          h('div', { style: styles.card },
            h('div', { style: styles.row },
              h('input', {
                type: 'text',
                placeholder: '搜索模型名 / 厂商 / 标签…',
                value: search,
                onChange: (e) => setSearch(e.target.value),
                style: { ...styles.input, flex: '1 1 200px' },
              }),
              h('select', {
                style: styles.select,
                value: selectedGroup,
                onChange: (e) => setSelectedGroup(e.target.value),
              },
                h('option', { value: '' }, '全部分组'),
                ...overview.groups.map((g) => h('option', { key: g.name, value: g.name }, `${g.name} (${g.ratio}x)`)),
              ),
              h('select', {
                style: styles.select,
                value: sortBy,
                onChange: (e) => setSortBy(e.target.value),
              },
                h('option', { value: 'requests_rank' }, '按请求量排行'),
                h('option', { value: 'tokens_rank' }, '按 Token 消耗排行'),
                h('option', { value: 'share_desc' }, '按使用率/份额排行'),
                overview.hasRecommendedOrder ? h('option', { value: 'recommended_rank' }, '站点推荐排序') : null,
                h('option', { value: 'success_desc' }, '成功率从高到低'),
                h('option', { value: 'tps_desc' }, '吞吐 (TPS) 从高到低'),
                h('option', { value: 'latency_asc' }, '延迟从低到高'),
                h('option', { value: 'price_asc' }, '价格从低到高'),
                h('option', { value: 'price_desc' }, '价格从高到低'),
                h('option', { value: 'name_asc' }, '名称 A-Z'),
                h('option', { value: 'default' }, '接口原始顺序'),
              ),
              h('label', { style: { display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer' } },
                h('input', {
                  type: 'checkbox',
                  checked: onlyAllowed,
                  disabled: !overview.keyModelsLoaded,
                  onChange: (e) => setOnlyAllowed(e.target.checked),
                }),
                '仅看当前 Key 可用',
              ),
              overview.rankings?.models?.length
                ? h('button', {
                    style: showRankings ? styles.btn : styles.btnGhost,
                    onClick: () => setShowRankings((v) => !v),
                  }, showRankings ? '收起使用率公示板' : `使用率公示板 (Top ${overview.rankings.models.length})`)
                : null,
              h('button', { style: styles.btnGhost, onClick: exportJson }, `导出 JSON (${filteredModels.length})`),
            ),
          ),

          showRankings && overview.rankings?.models?.length
            ? h('div', { style: styles.card },
                h('div', { style: { fontWeight: 600, marginBottom: '8px' } }, '模型使用率公示板 (/api/rankings)'),
                h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '8px' } },
                  overview.rankings.models.slice(0, 12).map((r) => h('div', {
                    key: r.model_name,
                    style: { padding: '8px 10px', borderRadius: '8px', background: 'var(--bg-primary, rgba(0,0,0,0.22))', border: '1px solid var(--border-primary, rgba(255,255,255,0.08))' },
                  },
                    h('div', { style: { display: 'flex', justifyContent: 'space-between', fontWeight: 600 } },
                      h('span', null, `#${r.rank} ${r.model_name}`),
                      h('span', { style: { color: '#34d399' } }, `${(Number(r.share || 0) * 100).toFixed(2)}%`),
                    ),
                    h('div', { style: { fontSize: '11px', opacity: 0.72, marginTop: '2px' } },
                      `${r.vendor || ''} · ${formatTokens(r.total_tokens)} tokens`),
                  )),
                ),
              )
            : null,

          h('div', { style: styles.tableWrap },
            h('table', { style: styles.table },
              h('thead', null,
                h('tr', null,
                  h('th', { style: styles.th }, 'Key 权限'),
                  h('th', { style: styles.th }, '模型名称'),
                  h('th', { style: styles.th }, '价格 (美元)'),
                  h('th', { style: styles.th }, '使用率 / 热度'),
                  h('th', { style: styles.th }, '24h 可用性 / 性能'),
                  h('th', { style: styles.th }, '所属分组'),
                  h('th', { style: styles.th }, '实测'),
                ),
              ),
              h('tbody', null,
                filteredModels.map((m) => {
                  const p = m.activePrice
                  const priceEl = p?.quotaType === 'per_call'
                    ? h('div', null, `${formatUsd(p.perCallUsd)} / 次`, h('div', { style: { opacity: 0.65, fontSize: '11px' } }, `分组 ${p.group} (${p.effectiveRatio}x)`))
                    : h('div', null,
                        `入 ${formatUsd(p?.inputPer1MUsd)} · 出 ${formatUsd(p?.outputPer1MUsd)} / 1M`,
                        p?.cacheReadPer1MUsd != null ? h('div', { style: { opacity: 0.65, fontSize: '11px' } }, `缓存 ${formatUsd(p.cacheReadPer1MUsd)} / 1M`) : null,
                        h('div', { style: { opacity: 0.65, fontSize: '11px' } }, `分组 ${p?.group} (${p?.effectiveRatio}x)${m.billingMode === 'tiered_expr' ? ' · 阶梯计费' : ''}`),
                      )
                  return h('tr', { key: m.modelName },
                    h('td', { style: styles.td },
                      m.keyAllowed === true
                        ? h('span', { style: styles.badgeOk }, '✓ 可用')
                        : m.keyAllowed === false
                          ? h('span', { style: styles.badgeNo }, '✗ 无权')
                          : h('span', { style: { opacity: 0.5 } }, '-'),
                    ),
                    h('td', { style: styles.td },
                      h('div', { style: { fontWeight: 600 } }, m.modelName),
                      m.vendorName ? h('div', { style: { fontSize: '11px', opacity: 0.65 } }, m.vendorName) : null,
                    ),
                    h('td', { style: styles.td }, priceEl),
                    h('td', { style: styles.td },
                      h('div', null,
                        m.usage?.share != null
                          ? h('span', { style: styles.badgeOk }, `${(m.usage.share * 100).toFixed(2)}% (#${m.usage.leaderboardRank})`)
                          : (m.usage?.requestsRank ? h('span', { style: { fontWeight: 500 } }, `请求 #${m.usage.requestsRank}`) : h('span', { style: { opacity: 0.5 } }, '-')),
                        (m.usage?.tokensRank || m.usage?.totalTokens != null)
                          ? h('div', { style: { fontSize: '11px', opacity: 0.68, marginTop: '2px' } },
                              [
                                m.usage?.requestsRank ? `请求#${m.usage.requestsRank}` : null,
                                m.usage?.tokensRank ? `Token#${m.usage.tokensRank}` : null,
                                m.usage?.totalTokens != null ? formatTokens(m.usage.totalTokens) : null,
                              ].filter(Boolean).join(' · '))
                          : null,
                      ),
                    ),
                    h('td', { style: styles.td },
                      m.perf
                        ? h('div', null,
                            h('span', { style: m.perf.successRate >= 95 ? styles.badgeOk : styles.badgeWarn }, `${m.perf.successRate}%`),
                            h('div', { style: { fontSize: '11px', opacity: 0.7, marginTop: '2px' } },
                              `${Math.round(m.perf.avgLatencyMs)}ms · ${m.perf.avgTps} tok/s`),
                          )
                        : h('span', { style: { opacity: 0.5 } }, '暂无数据'),
                    ),
                    h('td', { style: styles.td }, m.enableGroups.join(', ')),
                    h('td', { style: styles.td },
                      overview.keyModelsLoaded
                        ? (() => {
                            const pr = probeResults[m.modelName]
                            if (pr?.loading) return h('span', { style: { fontSize: '11px', opacity: 0.7 } }, '测速中…')
                            return h('div', null,
                              h('button', {
                                style: { ...styles.btnGhost, padding: '2px 8px', fontSize: '11px' },
                                onClick: () => runProbe(m.modelName),
                              }, '实测'),
                              pr ? h('div', { style: { fontSize: '11px', marginTop: '3px', color: pr.ok ? '#34d399' : '#f87171' } },
                                pr.ok ? `✓ ${pr.latencyMs}ms` : `✗ ${pr.error || '失败'}`) : null,
                            )
                          })()
                        : h('span', { style: { opacity: 0.4 } }, '-'),
                    ),
                  )
                }),
              ),
            ),
          ),
        ) : null,

        activeTab === 'recommend'
          ? h(RecommendTab, { siteUrl: urlInput || 'https://s3.ink', providerId, onSynced: () => loadAll(urlInput, providerId) })
          : null,

        activeTab === 'dshsync'
          ? h(DshSyncTab, { siteUrl: urlInput || 'https://s3.ink', state, overview, onDone: () => loadAll(urlInput, providerId) })
          : null,

        activeTab === 'logs'
          ? h(LogsTab, { siteUrl: urlInput || 'https://s3.ink', providerId, hasKey: Boolean(state?.target?.hasApiKey), hasAccountAuth })
          : null,

        activeTab === 'tokens'
          ? h(TokensTab, {
              siteUrl: urlInput || 'https://s3.ink',
              hasAccountAuth,
              onRequireAuth: () => setShowAuthPanel(true),
              onKeyChanged: () => loadAll(urlInput, providerId),
            })
          : null,

        activeTab === 'billing'
          ? h(AccountBillingTab, {
              siteUrl: urlInput || 'https://s3.ink',
              hasAccountAuth,
              publicInfo,
              onRequireAuth: () => setShowAuthPanel(true),
            })
          : null,

        activeTab === 'public'
          ? h(PublicInfoTab, {
              publicInfo,
              onRefresh: () => loadAll(urlInput, providerId),
            })
          : null,
      ))
    }

    function SettingsSection() {
      const [state, setState] = useState(null)
      const [siteUrl, setSiteUrl] = useState('')
      const [preferDshKey, setPreferDshKey] = useState(true)
      const [msg, setMsg] = useState('')

      const refresh = useCallback(async () => {
        try {
          const st = await apiFetch('/state')
          setState(st)
          setSiteUrl(st.config?.activeSiteUrl || 'https://s3.ink')
          setPreferDshKey(st.config?.preferDshKey !== false)
        } catch {}
      }, [])

      useEffect(() => { refresh() }, [refresh])

      const save = async () => {
        setMsg('')
        try {
          await apiFetch('/config', {
            method: 'POST',
            body: JSON.stringify({ activeSiteUrl: siteUrl, preferDshKey }),
          })
          setMsg('设置已保存')
          refresh()
        } catch (err) {
          setMsg('保存失败: ' + err.message)
        }
      }

      return h('div', { style: { padding: '8px 0' } },
        h('div', { style: styles.card },
          h('div', { style: { fontWeight: 600, marginBottom: '8px' } }, 'New-API 站点与 Key 复用设置'),
          h('div', { style: { ...styles.row, marginBottom: '10px' } },
            h('span', null, '默认中转站 URL:'),
            h('input', {
              type: 'text',
              value: siteUrl,
              onChange: (e) => setSiteUrl(e.target.value),
              style: { ...styles.input, flex: '1 1 240px' },
            }),
            h('button', { style: styles.btn, onClick: save }, '保存'),
          ),
          h('label', { style: { display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', marginBottom: '8px' } },
            h('input', {
              type: 'checkbox',
              checked: preferDshKey,
              onChange: (e) => setPreferDshKey(e.target.checked),
            }),
            '优先自动复用 DSH 模型配置中匹配该站点的 Provider Key',
          ),
          state?.providers?.length
            ? h('div', { style: { fontSize: '12px', opacity: 0.78 } },
                '已发现 DSH Provider: ',
                state.providers.map((p) => `${p.id} (${p.siteUrl}, ${p.hasKey ? '有Key' : '无Key'})`).join(' · '),
              )
            : null,
          msg ? h('div', { style: { fontSize: '12px', marginTop: '6px', color: '#34d399' } }, msg) : null,
        ),
        h(AuthPanel, { siteUrl: siteUrl || 'https://s3.ink', state, publicInfo: null, onDone: refresh }),
      )
    }

    return {
      inject: ['slots'],
      apply(clientCtx) {
        try {
          clientCtx.slots.inject('settings.section', () => clientCtx.slots.register({
            name: 'settings.section',
            id: 'newapi-pricing',
            order: 35,
            label: () => 'New-API 控制台',
          }, SettingsSection))

          clientCtx.slots.inject('sidebar.panellist', () => clientCtx.slots.register({
            name: 'sidebar.panellist',
            id: PANEL_ID,
            order: 45,
            label: () => 'New-API 控制台',
          }, (props) => h(PanelIcon, props)))

          clientCtx.slots.inject('main', () => clientCtx.slots.register({
            name: 'main',
            key: PANEL_ID,
          }, Dashboard))
        } catch (err) {
          console.error('[dsh-newapi-pricing] client slot register failed:', err)
        }
      },
    }
  },
})
