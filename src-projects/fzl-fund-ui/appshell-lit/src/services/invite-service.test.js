import { describe, expect, it, vi } from 'vitest'
import {
  createInviteService,
  createLocalInviteProvider,
  createRestInviteProvider,
} from './invite-service.js'
import { createShellEvents, bridgeInvites } from './shell-events.js'
import { storageKey } from '../storage-keys.js'

function createMemStorage() {
  const store = {}
  return {
    store,
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => {
      store[k] = String(v)
    },
    removeItem: (k) => {
      delete store[k]
    },
  }
}

describe('createLocalInviteProvider & createInviteService', () => {
  it('suporta convite nominal de uso único, expiração, bloqueio de e-mail divergente e revogação', async () => {
    let clock = Date.parse('2026-12-01T10:00:00.000Z')
    const mem = createMemStorage()
    const provider = createLocalInviteProvider({
      storage: () => mem,
      now: () => clock,
    })

    const alice = { id: 'u-alice', name: 'Alice', email: 'alice@fzl.test' }
    const bob = { id: 'u-bob', name: 'Bob', email: 'bob@fzl.test' }
    const charlie = { id: 'u-charlie', name: 'Charlie', email: 'charlie@fzl.test' }

    const inv = await provider.create({
      purpose: 'workspace-member',
      resourceId: 'ws-1',
      resourceName: 'Fundo Alpha',
      role: 'editor',
      mode: 'personal',
      inviter: alice,
      invitee: { email: 'bob@fzl.test', name: 'Bob' },
      ttlHours: 24,
      strictEmailMatch: 'block',
    })

    expect(inv.status).toBe('pending')
    expect((await provider.listSent({ user: alice })).length).toBe(1)
    expect((await provider.listReceived({ user: bob })).length).toBe(1)

    // E-mail diferente bloqueado quando strictEmailMatch='block'
    await expect(provider.accept({ token: inv.token, user: charlie })).rejects.toThrow(/bob@fzl\.test/)

    // Bob aceita
    const accepted = await provider.accept({ token: inv.token, user: bob })
    expect(accepted.invitation.status).toBe('accepted')
    expect(accepted.invitation.usesCount).toBe(1)

    // Uso único: segunda tentativa rejeitada
    await expect(provider.accept({ token: inv.token, user: bob })).rejects.toThrow(/utilizado/)

    // Convite expirado
    const shortInv = await provider.create({
      purpose: 'document-review',
      inviter: alice,
      invitee: { email: 'bob@fzl.test' },
      ttlHours: 1,
    })
    clock += 2 * 3600 * 1000
    const resolvedExpired = await provider.resolveToken(shortInv.token)
    expect(resolvedExpired?.status).toBe('expired')
    await expect(provider.accept({ token: shortInv.token, user: bob })).rejects.toThrow(/expirou/)

    // Revogação
    const active = await provider.create({ purpose: 'workspace-member', inviter: alice })
    const revoked = await provider.revoke({ id: active.id, user: alice })
    expect(revoked.status).toBe('revoked')
    await expect(provider.accept({ token: active.token, user: bob })).rejects.toThrow(/cancelado/)
  })

  it('suporta links compartilháveis multi-uso e convite de convidado (sem login prévio)', async () => {
    const mem = createMemStorage()
    const provider = createLocalInviteProvider({
      storage: () => mem,
      resolveRedirect: (inv) => `#/sala/${inv.resourceId}`,
    })

    const linkInv = await provider.create({
      purpose: 'webrtc-call',
      resourceId: 'sala-9',
      resourceName: 'Reunião P2P',
      mode: 'link',
      maxUses: 2,
      requireAuthToAccept: false,
      inviter: { id: 'u-1', name: 'Host' },
    })

    const res1 = await provider.accept({ token: linkInv.token, user: null })
    expect(res1.invitation.status).toBe('accepted')
    expect(res1.invitation.usesCount).toBe(1)
    expect(res1.redirectTo).toBe('#/sala/sala-9')

    // Ainda pendente para o 2º participante
    expect((await provider.resolveToken(linkInv.token)).status).toBe('pending')

    const res2 = await provider.accept({ token: linkInv.token, user: null })
    expect(res2.invitation.usesCount).toBe(2)

    // Atingiu maxUses=2 -> agora esgotado
    expect((await provider.resolveToken(linkInv.token)).status).toBe('accepted')
    await expect(provider.accept({ token: linkInv.token, user: null })).rejects.toThrow(/utilizado/)
  })

  it('createRestInviteProvider delega aos endpoints REST padrão via backendService', async () => {
    const mockClient = {
      post: vi.fn(async (path, body) => ({ id: 'r1', path, body })),
      get: vi.fn(async (path, opts) => ({ path, opts })),
    }
    const provider = createRestInviteProvider({
      backendName: 'api',
      basePath: '/custom-invites',
      client: () => mockClient,
    })

    await provider.create({ purpose: 'team' })
    expect(mockClient.post).toHaveBeenCalledWith('/custom-invites', { purpose: 'team' })

    await provider.resolveToken('tok 1')
    expect(mockClient.get).toHaveBeenCalledWith('/custom-invites/token/tok%201')

    await provider.accept({ token: 'tok1', user: { id: 'u1' } })
    expect(mockClient.post).toHaveBeenCalledWith('/custom-invites/token/tok1/accept', { user: { id: 'u1' } })

    await provider.decline({ token: 'tok1', reason: 'ocupado' })
    expect(mockClient.post).toHaveBeenCalledWith('/custom-invites/token/tok1/decline', {
      user: undefined,
      reason: 'ocupado',
    })

    await provider.revoke({ id: 'inv-9', user: { id: 'u1' } })
    expect(mockClient.post).toHaveBeenCalledWith('/custom-invites/inv-9/revoke', { user: { id: 'u1' } })

    await provider.listSent({ filters: { status: 'pending' } })
    expect(mockClient.get).toHaveBeenCalledWith('/custom-invites/sent', { query: { status: 'pending' } })
  })

  it('integra notifications, sessionStorage handoff pós-login, analytics e bridgeInvites', async () => {
    let clock = Date.parse('2026-12-01T12:00:00.000Z')
    const mem = createMemStorage()
    const sess = createMemStorage()

    // Cadastra usuários locais no storage para testar notificação automática ao destinatário
    mem.setItem(
      storageKey('auth:users'),
      JSON.stringify([
        { id: 'u-alice', name: 'Alice', email: 'alice@fzl.test' },
        { id: 'u-bob', name: 'Bob', email: 'bob@fzl.test' },
      ]),
    )

    let currentUser = { id: 'u-alice', name: 'Alice', email: 'alice@fzl.test' }
    const addNotif = vi.fn()
    const track = vi.fn()
    const events = createShellEvents()

    const localProv = createLocalInviteProvider({ storage: () => mem, now: () => clock })
    const svc = createInviteService({
      auth: { getCurrentUser: () => currentUser },
      notifications: { add: addNotif },
      analytics: { track },
      i18n: { t: (k, p) => `${k}${p ? JSON.stringify(p) : ''}` },
      storage: () => mem,
      sessionStore: () => sess,
      localProvider: localProv,
      now: () => clock,
    })

    const receivedEvents = []
    const offBridge = bridgeInvites(events, svc)
    events.on('invite:created', (d) => receivedEvents.push(['created', d.url]))
    events.on('invite:accepted', (d) => receivedEvents.push(['accepted', d.redirectTo]))

    const onAcceptHook = vi.fn()
    svc.use({
      enabled: true,
      routePrefix: 'convite',
      notifyOnReceive: true,
      purposes: {
        'workspace-member': {
          id: 'workspace-member',
          label: 'Membro',
          resolveRedirect: (inv) => `#/ws/${inv.resourceId}`,
        },
      },
      onAccept: onAcceptHook,
    })

    const created = await svc.create({
      purpose: 'workspace-member',
      resourceId: 'alpha',
      resourceName: 'Alpha Fund',
      invitee: { email: 'bob@fzl.test' },
    })

    // Bob recebeu notificação com href direto para #/convite/:token
    expect(addNotif).toHaveBeenCalledWith(
      'u-bob',
      expect.objectContaining({ href: `#/convite/${created.token}` }),
    )
    expect(track).toHaveBeenCalledWith('invite_created', { purpose: 'workspace-member', mode: 'personal' })

    // Pending invite auth handoff (persiste e limpa ao aceitar)
    svc.savePendingInvite({ token: created.token, email: 'bob@fzl.test' })
    expect(svc.getPendingInvite()?.token).toBe(created.token)

    currentUser = { id: 'u-bob', name: 'Bob', email: 'bob@fzl.test' }
    const acceptRes = await svc.accept(created.token)
    expect(acceptRes.redirectTo).toBe('#/ws/alpha')
    expect(svc.getPendingInvite()).toBeNull()
    expect(onAcceptHook).toHaveBeenCalledTimes(1)
    expect(receivedEvents).toContainEqual(['accepted', '#/ws/alpha'])

    // Notificou Alice que Bob aceitou
    expect(addNotif).toHaveBeenCalledWith(
      'u-alice',
      expect.objectContaining({ href: '#/convites' }),
    )

    offBridge()
  })
})
