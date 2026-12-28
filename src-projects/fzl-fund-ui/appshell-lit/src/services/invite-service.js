/**
 * Serviço opt-in de Convites Multi-Finalidade do AppShell (`fzl-fund-appshell--lit`).
 *
 * Só ativa rotas, item no drawer e fluxos de aceitação/envio quando a aplicação
 * habilita explicitamente `invites: { enabled: true, ... }` no `appshell.config.js`
 * ou em `createAppShell({ invites })`.
 *
 * Segue o mesmo padrão plugável de `auth-service.js`:
 * - `localInviteProvider`: usa `localStorage` para prototipagem e demos offline.
 * - `createRestInviteProvider`: adaptador REST pronto sobre `backendService`.
 * - Provedor customizado: qualquer objeto implementando `{ create, resolveToken, accept, decline, revoke, ... }`.
 */
import { analyticsService } from './analytics-service.js'
import { authService } from './auth-service.js'
import { backend } from './backend-service.js'
import { i18nService } from './i18n-service.js'
import { notificationService } from './notification-service.js'
import { storageKey } from '../storage-keys.js'

const PENDING_TTL_MS = 2 * 60 * 60 * 1000

function safeGenerateToken() {
  if (typeof globalThis.crypto !== 'undefined') {
    if (typeof globalThis.crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(16)
      globalThis.crypto.getRandomValues(bytes)
      let bin = ''
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
      const b64 = typeof globalThis.btoa === 'function' ? globalThis.btoa(bin) : Buffer.from(bytes).toString('base64')
      return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    }
    if (typeof globalThis.crypto.randomUUID === 'function') {
      return globalThis.crypto.randomUUID().replace(/-/g, '')
    }
  }
  return `inv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`
}

function safeId() {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID()
  }
  return `id_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

function buildUrlForToken(token, { baseUrl = '', routePrefix = 'convite' } = {}) {
  const cleanPrefix = String(routePrefix || 'convite').replace(/^[/#]+|[/#]+$/g, '') || 'convite'
  const hash = `#/${cleanPrefix}/${encodeURIComponent(String(token ?? '').trim())}`
  if (baseUrl) {
    return `${String(baseUrl).replace(/#.*$/, '')}${hash}`
  }
  const win = globalThis.window
  if (win?.location) {
    const origin = win.location.origin && win.location.origin !== 'null' ? win.location.origin : ''
    const pathname = win.location.pathname || '/'
    return `${origin}${pathname}${hash}`
  }
  return hash
}

function computeStatus(record, nowMs = Date.now()) {
  if (!record) return 'expired'
  if (record.status === 'revoked' || record.status === 'declined' || record.status === 'accepted') {
    return record.status
  }
  if (record.expiresAt) {
    const exp = Date.parse(record.expiresAt)
    if (!Number.isNaN(exp) && exp <= nowMs) return 'expired'
  }
  if (record.mode === 'link' && record.maxUses > 0 && (record.usesCount ?? 0) >= record.maxUses) {
    return 'accepted'
  }
  return record.status || 'pending'
}

export function createLocalInviteProvider({
  storage = () => globalThis.localStorage,
  now = () => Date.now(),
  resolveRedirect = null,
} = {}) {
  const key = () => storageKey('invites:records')
  const subscribers = new Set()

  function readAll() {
    try {
      const raw = storage()?.getItem(key())
      const parsed = raw ? JSON.parse(raw) : []
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }

  function writeAll(records) {
    try {
      storage()?.setItem(key(), JSON.stringify(records))
    } catch {
      // Sem localStorage: mantém operação em memória na chamada
    }
    subscribers.forEach((fn) => fn())
  }

  globalThis.addEventListener?.('storage', (e) => {
    if (e.key === key()) {
      subscribers.forEach((fn) => fn())
    }
  })

  return {
    async create(input) {
      if (!input?.purpose) {
        throw new Error('Convite inválido: informe a finalidade ("purpose").')
      }
      const ts = now()
      const mode = input.mode || 'personal'
      const ttlHours = input.ttlHours ?? 72
      const maxUses = input.maxUses ?? (mode === 'link' ? 0 : 1)

      const record = {
        id: safeId(),
        token: input.token || safeGenerateToken(),
        purpose: input.purpose,
        resourceId: input.resourceId || undefined,
        resourceName: input.resourceName || undefined,
        role: input.role || undefined,
        mode,
        inviter: input.inviter || { id: 'local', name: 'Usuário' },
        invitee: input.invitee || undefined,
        message: input.message || undefined,
        status: 'pending',
        maxUses,
        usesCount: 0,
        createdAt: new Date(ts).toISOString(),
        expiresAt: ttlHours > 0 ? new Date(ts + ttlHours * 3600 * 1000).toISOString() : undefined,
        requireAuthToAccept: input.requireAuthToAccept ?? true,
        strictEmailMatch: input.strictEmailMatch ?? 'warn',
        metadata: input.metadata || undefined,
      }

      const next = [record, ...readAll()]
      writeAll(next)
      return record
    },

    async resolveToken(token) {
      if (!token) return null
      const found = readAll().find((r) => r.token === token)
      if (!found) return null
      return { ...found, status: computeStatus(found, now()) }
    },

    async accept({ token, user = null } = {}) {
      const all = readAll()
      const idx = all.findIndex((r) => r.token === token)
      if (idx === -1) {
        throw new Error('Convite não encontrado.')
      }
      const existing = all[idx]
      const currentStatus = computeStatus(existing, now())
      if (currentStatus === 'revoked') throw new Error('Este convite foi cancelado pelo remetente.')
      if (currentStatus === 'expired') throw new Error('Este convite expirou.')
      if (currentStatus === 'declined') throw new Error('Este convite já foi recusado.')
      if (currentStatus === 'accepted') {
        throw new Error('Este convite já foi utilizado.')
      }

      const needsAuth = existing.requireAuthToAccept ?? true
      if (needsAuth && !user?.id && !user?.email) {
        throw new Error('Entre na sua conta para aceitar este convite.')
      }

      if (
        existing.mode === 'personal' &&
        existing.strictEmailMatch === 'block' &&
        existing.invitee?.email &&
        user?.email &&
        existing.invitee.email.trim().toLowerCase() !== user.email.trim().toLowerCase()
      ) {
        throw new Error(`Este convite é exclusivo para ${existing.invitee.email}.`)
      }

      const nextUses = (existing.usesCount ?? 0) + 1
      const exhausted = existing.mode === 'personal' || (existing.maxUses > 0 && nextUses >= existing.maxUses)
      const respondedAt = new Date(now()).toISOString()

      const stored = {
        ...existing,
        usesCount: nextUses,
        status: exhausted ? 'accepted' : 'pending',
        respondedAt,
        invitee:
          existing.mode === 'personal'
            ? {
                ...(existing.invitee ?? {}),
                userId: user?.id ?? existing.invitee?.userId,
                name: existing.invitee?.name ?? user?.name,
                email: existing.invitee?.email ?? user?.email,
              }
            : existing.invitee,
      }

      const nextAll = [...all]
      nextAll[idx] = stored
      writeAll(nextAll)

      const acceptedView = { ...stored, status: 'accepted' }
      const redirectTo = typeof resolveRedirect === 'function' ? resolveRedirect(acceptedView) : undefined
      return { invitation: acceptedView, redirectTo }
    },

    async decline({ token, reason } = {}) {
      const all = readAll()
      const idx = all.findIndex((r) => r.token === token)
      if (idx === -1) throw new Error('Convite não encontrado.')
      const existing = all[idx]
      const currentStatus = computeStatus(existing, now())
      if (currentStatus !== 'pending') {
        throw new Error('Este convite não pode mais ser recusado.')
      }

      const respondedAt = new Date(now()).toISOString()
      const isMultiUseLink = existing.mode === 'link' && (existing.maxUses === 0 || existing.maxUses > 1)
      const declined = {
        ...existing,
        status: 'declined',
        respondedAt,
        ...(reason ? { metadata: { ...(existing.metadata ?? {}), declineReason: reason } } : {}),
      }

      if (!isMultiUseLink) {
        const nextAll = [...all]
        nextAll[idx] = declined
        writeAll(nextAll)
      }
      return declined
    },

    async revoke({ id } = {}) {
      const all = readAll()
      const idx = all.findIndex((r) => r.id === id)
      if (idx === -1) throw new Error('Convite não encontrado.')
      const revoked = {
        ...all[idx],
        status: 'revoked',
        respondedAt: new Date(now()).toISOString(),
      }
      const nextAll = [...all]
      nextAll[idx] = revoked
      writeAll(nextAll)
      return revoked
    },

    async resend({ id } = {}) {
      const all = readAll()
      const idx = all.findIndex((r) => r.id === id)
      if (idx === -1) throw new Error('Convite não encontrado.')
      const existing = all[idx]
      if (existing.status === 'accepted' || existing.status === 'revoked') {
        throw new Error('Não é possível reenviar um convite já concluído ou revogado.')
      }
      const ts = now()
      const updated = {
        ...existing,
        status: 'pending',
        expiresAt: new Date(ts + 72 * 3600 * 1000).toISOString(),
        metadata: {
          ...(existing.metadata ?? {}),
          lastResentAt: new Date(ts).toISOString(),
        },
      }
      const nextAll = [...all]
      nextAll[idx] = updated
      writeAll(nextAll)
      return updated
    },

    async listSent({ user, filters = {} } = {}) {
      if (user === null) return []
      const userId = user?.id
      const userEmail = user?.email?.trim().toLowerCase()
      return readAll()
        .map((r) => ({ ...r, status: computeStatus(r, now()) }))
        .filter((r) => {
          if (user) {
            const sameId = userId && r.inviter?.id === userId
            const sameEmail = userEmail && r.inviter?.email?.trim().toLowerCase() === userEmail
            if (!sameId && !sameEmail) return false
          }
          if (filters.purpose && r.purpose !== filters.purpose) return false
          if (filters.status && filters.status !== 'all' && r.status !== filters.status) return false
          return true
        })
    },

    async listReceived({ user, filters = {} } = {}) {
      if (!user || (!user.id && !user.email)) return []
      const userId = user.id
      const userEmail = user.email?.trim().toLowerCase()
      return readAll()
        .map((r) => ({ ...r, status: computeStatus(r, now()) }))
        .filter((r) => {
          const sameId = userId && r.invitee?.userId === userId
          const sameEmail = userEmail && r.invitee?.email?.trim().toLowerCase() === userEmail
          if (!sameId && !sameEmail) return false
          if (filters.purpose && r.purpose !== filters.purpose) return false
          if (filters.status && filters.status !== 'all' && r.status !== filters.status) return false
          return true
        })
    },

    subscribe(fn) {
      subscribers.add(fn)
      return () => subscribers.delete(fn)
    },
  }
}

export function createRestInviteProvider({
  backendName = 'api',
  basePath = '/invites',
  client = backend,
} = {}) {
  const cleanBase = String(basePath || '/invites').replace(/\/+$/, '') || '/invites'
  const api = () => client(backendName)

  return {
    create(input) {
      return api().post(cleanBase, input)
    },
    resolveToken(token) {
      return api().get(`${cleanBase}/token/${encodeURIComponent(token)}`)
    },
    accept({ token, user }) {
      return api().post(`${cleanBase}/token/${encodeURIComponent(token)}/accept`, { user })
    },
    decline({ token, user, reason }) {
      return api().post(`${cleanBase}/token/${encodeURIComponent(token)}/decline`, { user, reason })
    },
    revoke({ id, user }) {
      return api().post(`${cleanBase}/${encodeURIComponent(id)}/revoke`, { user })
    },
    resend({ id, user }) {
      return api().post(`${cleanBase}/${encodeURIComponent(id)}/resend`, { user })
    },
    listSent({ filters = {} } = {}) {
      return api().get(`${cleanBase}/sent`, { query: filters })
    },
    listReceived({ filters = {} } = {}) {
      return api().get(`${cleanBase}/received`, { query: filters })
    },
  }
}

export const localInviteProvider = createLocalInviteProvider()

export function createInviteService({
  auth = authService,
  notifications = notificationService,
  analytics = analyticsService,
  i18n = i18nService,
  storage = () => globalThis.localStorage,
  sessionStore = () => globalThis.sessionStorage,
  localProvider = localInviteProvider,
  restProviderFactory = createRestInviteProvider,
  now = () => Date.now(),
} = {}) {
  const eventListeners = new Set()
  const stateListeners = new Set()
  let unsubProvider = null

  let config = null
  let activeProvider = localProvider

  const pendingKey = () => storageKey('invites:pending')

  function emitEvent(type, detail = {}) {
    eventListeners.forEach((fn) => fn({ type, ...detail }))
  }

  function notifyChange() {
    stateListeners.forEach((fn) => fn())
  }

  function findLocalUserIdByEmail(email) {
    if (!email) return null
    try {
      const raw = storage()?.getItem(storageKey('auth:users'))
      const users = raw ? JSON.parse(raw) : []
      const clean = email.trim().toLowerCase()
      const match = Array.isArray(users)
        ? users.find((u) => u.email?.trim().toLowerCase() === clean)
        : null
      return match?.id ?? null
    } catch {
      return null
    }
  }

  function resolveRedirectFor(invitation) {
    if (!invitation) return undefined
    const cfg = service.getPurpose(invitation.purpose)
    if (typeof cfg?.resolveRedirect === 'function') {
      return cfg.resolveRedirect(invitation)
    }
    return cfg?.defaultRedirect
  }

  function currentUserRef() {
    const user = auth?.getCurrentUser?.()
    if (!user) return null
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl ?? null,
    }
  }

  function resolvePurposeLabel(purposeId) {
    const cfg = service.getPurpose(purposeId)
    if (!cfg) return purposeId
    if (cfg.labelKey && i18n?.t) {
      return i18n.t(cfg.labelKey)
    }
    return cfg.label || purposeId
  }

  function resolveLocalizedPurposes() {
    const rawPurposes = config?.purposes ?? {}
    return Object.entries(rawPurposes).map(([id, cfg]) => ({
      ...cfg,
      id: cfg.id || id,
      label: cfg.labelKey && i18n?.t ? i18n.t(cfg.labelKey) : cfg.label || id,
      description: cfg.descriptionKey && i18n?.t ? i18n.t(cfg.descriptionKey) : cfg.description || '',
      roles: Array.isArray(cfg.roles)
        ? cfg.roles.map((r) => ({
            ...r,
            label: r.labelKey && i18n?.t ? i18n.t(r.labelKey) : r.label || r.value,
          }))
        : undefined,
    }))
  }

  const service = {
    use(nextConfig = null) {
      unsubProvider?.()
      unsubProvider = null

      if (!nextConfig || nextConfig.enabled !== true) {
        config = null
        activeProvider = localProvider
        notifyChange()
        return
      }

      config = { ...nextConfig }
      if (config.provider) {
        activeProvider = config.provider
      } else if (config.backend) {
        activeProvider = restProviderFactory({
          backendName: config.backend,
          basePath: config.basePath || '/invites',
        })
      } else {
        activeProvider = localProvider
      }

      if (activeProvider?.subscribe) {
        unsubProvider = activeProvider.subscribe(() => notifyChange())
      }
      notifyChange()
    },

    isConfigured() {
      return Boolean(config?.enabled)
    },

    getConfig() {
      return config
    },

    getProvider() {
      return activeProvider
    },

    getPurposes() {
      return resolveLocalizedPurposes()
    },

    getPurpose(id) {
      if (!config?.purposes || !id) return null
      return config.purposes[id] ?? null
    },

    buildInviteUrl(token) {
      return buildUrlForToken(token, { routePrefix: config?.routePrefix || 'convite' })
    },

    savePendingInvite({ token, email = '' } = {}) {
      if (!token) return
      try {
        sessionStore()?.setItem(
          pendingKey(),
          JSON.stringify({ token, email, savedAt: now() }),
        )
      } catch {
        // Sem sessionStorage: segue sem persistência entre páginas
      }
    },

    getPendingInvite() {
      try {
        const raw = sessionStore()?.getItem(pendingKey())
        if (!raw) return null
        const parsed = JSON.parse(raw)
        if (!parsed?.token) return null
        if (parsed.savedAt && now() - parsed.savedAt > PENDING_TTL_MS) {
          sessionStore()?.removeItem(pendingKey())
          return null
        }
        return parsed
      } catch {
        return null
      }
    },

    clearPendingInvite() {
      try {
        sessionStore()?.removeItem(pendingKey())
      } catch {
        // Ignore
      }
    },

    async create(input) {
      const purposeCfg = service.getPurpose(input?.purpose)
      const inviter = currentUserRef() ?? { id: 'local', name: 'Usuário' }
      const mode = input?.mode || 'personal'
      const normalized = {
        ...input,
        mode,
        inviter,
        role: input?.role ?? purposeCfg?.defaultRole,
        ttlHours: input?.ttlHours ?? purposeCfg?.defaultTtlHours ?? config?.defaultTtlHours ?? 72,
        maxUses: input?.maxUses ?? (mode === 'link' ? (purposeCfg?.allowMultiUse === false ? 1 : 0) : 1),
        requireAuthToAccept: input?.requireAuthToAccept ?? purposeCfg?.requireAuthToAccept ?? true,
        strictEmailMatch:
          input?.strictEmailMatch ?? purposeCfg?.strictEmailMatch ?? config?.strictEmailMatch ?? 'warn',
      }

      try {
        const created = await activeProvider.create(normalized)
        const url = service.buildInviteUrl(created.token)
        await config?.onCreate?.({ invitation: created, url, user: inviter })

        if (config?.notifyOnReceive !== false && created.mode === 'personal') {
          const targetId = created.invitee?.userId || findLocalUserIdByEmail(created.invitee?.email)
          if (targetId && notifications?.add) {
            const pLabel = resolvePurposeLabel(created.purpose)
            notifications.add(targetId, {
              title: i18n?.t?.('invites.notificationTitle', { purpose: pLabel }) || `Novo convite: ${pLabel}`,
              body:
                created.resourceName ||
                i18n?.t?.('invites.notificationBody', { inviter: inviter.name || 'Alguém' }) ||
                `Enviado por ${inviter.name || 'Alguém'}`,
              href: `#/${config?.routePrefix || 'convite'}/${encodeURIComponent(created.token)}`,
            })
          }
          emitEvent('received', { invitation: created })
        }

        emitEvent('created', { invitation: created, url })
        analytics?.track?.('invite_created', { purpose: created.purpose, mode: created.mode })
        notifyChange()
        return created
      } catch (err) {
        emitEvent('error', { action: 'create', error: err })
        throw err
      }
    },

    async resolveToken(token) {
      try {
        return await activeProvider.resolveToken(token)
      } catch (err) {
        emitEvent('error', { action: 'resolve', error: err })
        throw err
      }
    },

    async accept(token) {
      const user = currentUserRef()
      try {
        const result = await activeProvider.accept({ token, user })
        const redirectTo = result.redirectTo ?? resolveRedirectFor(result.invitation)
        service.clearPendingInvite()
        await config?.onAccept?.({ invitation: result.invitation, user, redirectTo })

        if (config?.notifyOnReceive !== false && result.invitation?.inviter?.id && notifications?.add) {
          if (result.invitation.inviter.id !== user?.id) {
            const who = user?.name || user?.email || 'Convidado'
            notifications.add(result.invitation.inviter.id, {
              title: i18n?.t?.('invites.acceptedNotificationTitle') || 'Convite aceito',
              body: `${who} — ${result.invitation.resourceName || resolvePurposeLabel(result.invitation.purpose)}`,
              href: '#/convites',
            })
          }
        }

        emitEvent('accepted', { invitation: result.invitation, user, redirectTo })
        analytics?.track?.('invite_accepted', {
          purpose: result.invitation.purpose,
          mode: result.invitation.mode,
        })
        notifyChange()
        return { invitation: result.invitation, redirectTo }
      } catch (err) {
        emitEvent('error', { action: 'accept', error: err })
        throw err
      }
    },

    async decline(token, reason) {
      const user = currentUserRef()
      try {
        const declined = await activeProvider.decline({ token, user, reason })
        service.clearPendingInvite()
        await config?.onDecline?.({ invitation: declined, user, reason })
        emitEvent('declined', { invitation: declined, user, reason })
        analytics?.track?.('invite_declined', { purpose: declined.purpose })
        notifyChange()
        return declined
      } catch (err) {
        emitEvent('error', { action: 'decline', error: err })
        throw err
      }
    },

    async revoke(id) {
      const user = currentUserRef()
      try {
        const revoked = await activeProvider.revoke({ id, user })
        emitEvent('revoked', { invitation: revoked, user })
        analytics?.track?.('invite_revoked', { purpose: revoked.purpose })
        notifyChange()
        return revoked
      } catch (err) {
        emitEvent('error', { action: 'revoke', error: err })
        throw err
      }
    },

    async resend(id) {
      if (!activeProvider?.resend) return null
      const user = currentUserRef()
      try {
        const updated = await activeProvider.resend({ id, user })
        notifyChange()
        return updated
      } catch (err) {
        emitEvent('error', { action: 'resend', error: err })
        throw err
      }
    },

    async listSent(filters = {}) {
      if (!activeProvider?.listSent) return []
      return activeProvider.listSent({ user: currentUserRef(), filters })
    },

    async listReceived(filters = {}) {
      if (!activeProvider?.listReceived) return []
      return activeProvider.listReceived({ user: currentUserRef(), filters })
    },

    /** Ponte para shellEvents (`invites:*` -> `invite:*`). */
    subscribe(fn) {
      eventListeners.add(fn)
      return () => eventListeners.delete(fn)
    },

    onChange(fn) {
      stateListeners.add(fn)
      return () => stateListeners.delete(fn)
    },
  }

  return service
}

export const inviteService = createInviteService()
