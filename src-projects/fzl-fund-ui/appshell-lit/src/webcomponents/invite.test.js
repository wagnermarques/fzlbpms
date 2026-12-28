// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  FzlInviteComposer,
  FzlInviteAccept,
  FzlInviteManager,
  FzlInviteController,
  generateQrMatrix,
  renderQrSvg,
} from '@fzl/webcomponents-lit/invite';
import { createInviteService, createLocalInviteProvider } from '../services/invite-service.js';
import { authService, localProvider } from '../services/auth-service.js';
import { inviteService } from '../services/invite-service.js';
import './auth-view.js';
import './invite-accept-view.js';
import './invites-view.js';

function memoryStorage() {
  const data = {};
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = String(v);
    },
    removeItem: (k) => {
      delete data[k];
    },
  };
}

describe('QR SVG generator & FzlInviteController', () => {
  it('gera matriz QR V1-V14 válida e SVG offline sem requests externos', () => {
    const shortMatrix = generateQrMatrix('https://fzl.app/#/convite/abc');
    expect(shortMatrix.length).toBeGreaterThanOrEqual(25);
    expect(shortMatrix.length).toBe(shortMatrix[0].length);
    // Padrão localizador canto superior esquerdo (7x7 borda escura)
    expect(shortMatrix[0][0]).toBe(true);
    expect(shortMatrix[6][6]).toBe(true);
    expect(shortMatrix[1][1]).toBe(false);

    // Payload longo (>= 250 bytes -> versão 10+ com 16-bit byte count)
    const longUrl = `https://example.com/#/convite/${'a'.repeat(240)}`;
    const longSvg = renderQrSvg(longUrl, { label: 'QR Convite' });
    expect(longSvg).toContain('<svg');
    expect(longSvg).toContain('aria-label="QR Convite"');
    expect(longSvg).not.toContain('http://api.qrserver');
  });

  it('FzlInviteController cria, resolve, aceita e atualiza listas no provider', async () => {
    const mem = memoryStorage();
    const provider = createLocalInviteProvider({ storage: () => mem });
    const host = {
      addController: vi.fn(),
      removeController: vi.fn(),
      requestUpdate: vi.fn(),
      dispatchEvent: vi.fn(() => true),
    };

    const ctrl = new FzlInviteController(host, {
      provider,
      purposes: {
        'doc-review': { id: 'doc-review', label: 'Revisão', defaultRole: 'reviewer', defaultTtlHours: 48 },
      },
      currentUser: { id: 'u1', name: 'Ana', email: 'ana@test.com' },
    });

    const created = await ctrl.createInvite({
      purpose: 'doc-review',
      resourceName: 'Parecer CVM',
      invitee: { email: 'bob@test.com' },
    });
    expect(created.role).toBe('reviewer');
    expect(host.dispatchEvent).toHaveBeenCalled();

    ctrl.setCurrentUser({ id: 'u2', name: 'Bob', email: 'bob@test.com' });
    await ctrl.refreshLists();
    expect(ctrl.received.length).toBe(1);

    const acc = await ctrl.acceptInvite(created.token);
    expect(acc?.invitation.status).toBe('accepted');
  });
});

describe('Invite Web Components (<fzl-invite-composer>, <fzl-invite-accept>, <fzl-invite-manager>)', () => {
  /** @type {HTMLElement[]} */
  let mounted = [];

  function mount(htmlStr) {
    const div = document.createElement('div');
    div.innerHTML = htmlStr.trim();
    const el = div.firstElementChild;
    document.body.appendChild(el);
    mounted.push(el);
    return el;
  }

  afterEach(() => {
    for (const el of mounted) el.remove();
    mounted = [];
  });

  it('fzl-invite-composer preenche destinatário via fzl-contact-picker, cria convite e gera QR + share', async () => {
    expect(customElements.get('fzl-invite-composer')).toBe(FzlInviteComposer);

    const composer = mount(`<fzl-invite-composer purpose="workspace-member" show-qr></fzl-invite-composer>`);
    composer.purposes = [
      {
        id: 'workspace-member',
        label: 'Equipe',
        roles: [
          { value: 'viewer', label: 'Leitor' },
          { value: 'editor', label: 'Editor' },
        ],
        defaultRole: 'editor',
      },
    ];
    await composer.updateComplete;

    // Abre Contact Picker e simula seleção de contato
    const togglePickerBtn = Array.from(composer.shadowRoot.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Selecionar contato')
    );
    expect(togglePickerBtn).toBeDefined();
    togglePickerBtn.click();
    await composer.updateComplete;

    const picker = composer.shadowRoot.querySelector('fzl-contact-picker');
    expect(picker).not.toBeNull();
    picker.dispatchEvent(
      new CustomEvent('fzl-contact-select', {
        bubbles: true,
        composed: true,
        detail: {
          contacts: [
            { id: 'c1', name: ['Maria Oliveira'], email: ['maria@fzl.com'], tel: ['+55 11 99888-7766'] },
          ],
          isNative: false,
        },
      })
    );
    await composer.updateComplete;

    expect(composer.shadowRoot.querySelector('#fzl-inv-email').value).toBe('maria@fzl.com');
    expect(composer.shadowRoot.querySelector('#fzl-inv-name').value).toBe('Maria Oliveira');

    let createdEvent = null;
    composer.addEventListener('fzl-invite-created', (e) => {
      createdEvent = e.detail;
    });

    composer.shadowRoot.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((r) => setTimeout(r, 20));
    await composer.updateComplete;

    expect(createdEvent).not.toBeNull();
    expect(createdEvent.invitation.invitee.email).toBe('maria@fzl.com');
    expect(createdEvent.url).toContain('#/convite/');
    expect(composer.shadowRoot.querySelector('svg[part="qr-code"]')).not.toBeNull();
  });

  it('fzl-invite-accept lida com login obrigatório, mismatch warn vs block e link de convidado', async () => {
    expect(customElements.get('fzl-invite-accept')).toBe(FzlInviteAccept);

    const baseInv = {
      id: 'i1',
      token: 'tok-1',
      purpose: 'workspace-member',
      resourceName: 'Workspace Demo',
      mode: 'personal',
      inviter: { id: 'u1', name: 'Alice' },
      invitee: { email: 'esperado@fzl.com' },
      status: 'pending',
      maxUses: 1,
      usesCount: 0,
      createdAt: '2026-12-01T10:00:00.000Z',
      requireAuthToAccept: true,
    };

    const el = mount(`<fzl-invite-accept></fzl-invite-accept>`);
    el.invitation = baseInv;
    el.currentUser = null;
    await el.updateComplete;

    // Sem usuário e requireAuth=true -> solicita login e dispara fzl-invite-auth-request
    let authReq = null;
    el.addEventListener('fzl-invite-auth-request', (e) => {
      authReq = e.detail;
    });
    const signInBtn = Array.from(el.shadowRoot.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Entrar para aceitar')
    );
    expect(signInBtn).toBeDefined();
    signInBtn.click();
    expect(authReq).toEqual({ mode: 'signin', token: 'tok-1', email: 'esperado@fzl.com' });

    // Mismatch warn: exibe aviso mas deixa Aceitar habilitado
    el.currentUser = { id: 'u2', email: 'outro@fzl.com' };
    el.strictEmailMatch = 'warn';
    await el.updateComplete;
    const acceptBtnWarn = Array.from(el.shadowRoot.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Aceitar convite')
    );
    expect(acceptBtnWarn.disabled).toBe(false);

    // Mismatch block: desabilita Aceitar
    el.strictEmailMatch = 'block';
    await el.updateComplete;
    const acceptBtnBlock = Array.from(el.shadowRoot.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Aceitar convite')
    );
    expect(acceptBtnBlock.disabled).toBe(true);

    // Guest link (requireAuthToAccept = false) sem usuário logado aceita direto
    el.invitation = {
      ...baseInv,
      mode: 'link',
      requireAuthToAccept: false,
      invitee: undefined,
    };
    el.currentUser = null;
    await el.updateComplete;

    let acceptedEvt = null;
    el.addEventListener('fzl-invite-accept', (e) => {
      acceptedEvt = e.detail;
    });
    Array.from(el.shadowRoot.querySelectorAll('button'))
      .find((b) => b.textContent.includes('Aceitar convite'))
      .click();
    await el.updateComplete;
    expect(acceptedEvt?.invitation.status).toBe('accepted');
  });

  it('fzl-invite-manager filtra por status/finalidade e alterna abas Recebidos / Enviados', async () => {
    expect(customElements.get('fzl-invite-manager')).toBe(FzlInviteManager);

    const mgr = mount(`<fzl-invite-manager></fzl-invite-manager>`);
    mgr.received = [
      {
        id: 'r1',
        token: 'tr1',
        purpose: 'workspace-member',
        resourceName: 'Workspace A',
        mode: 'personal',
        inviter: { name: 'Ana' },
        status: 'pending',
        maxUses: 1,
        usesCount: 0,
        createdAt: '2026-12-01T10:00:00Z',
      },
      {
        id: 'r2',
        token: 'tr2',
        purpose: 'document-review',
        resourceName: 'Doc B',
        mode: 'personal',
        inviter: { name: 'João' },
        status: 'accepted',
        maxUses: 1,
        usesCount: 1,
        createdAt: '2026-12-01T11:00:00Z',
      },
    ];
    mgr.sent = [
      {
        id: 's1',
        token: 'ts1',
        purpose: 'webrtc-call',
        resourceName: 'Sala 1',
        mode: 'link',
        inviter: { name: 'Eu' },
        status: 'pending',
        maxUses: 5,
        usesCount: 2,
        createdAt: '2026-12-01T12:00:00Z',
      },
    ];
    await mgr.updateComplete;

    expect(mgr.shadowRoot.querySelectorAll('.item-card').length).toBe(2);

    mgr.statusFilter = 'pending';
    await mgr.updateComplete;
    expect(mgr.shadowRoot.querySelectorAll('.item-card').length).toBe(1);

    mgr.statusFilter = 'all';
    mgr.activeTab = 'sent';
    await mgr.updateComplete;
    const cards = mgr.shadowRoot.querySelectorAll('.item-card');
    expect(cards.length).toBe(1);
    expect(cards[0].textContent).toContain('2/5');
  });
});

describe('Auth Handoff end-to-end (<invite-accept-view> -> <auth-view> -> retorno automático)', () => {
  beforeEach(async () => {
    vi.stubGlobal('localStorage', memoryStorage());
    vi.stubGlobal('sessionStorage', memoryStorage());
    authService.use(localProvider);
    await authService.signOut();
    inviteService.use({
      enabled: true,
      purposes: {
        'workspace-member': {
          id: 'workspace-member',
          label: 'Membro',
          requireAuthToAccept: true,
          strictEmailMatch: 'warn',
          resolveRedirect: () => '#/developers',
        },
      },
    });
  });

  afterEach(async () => {
    inviteService.clearPendingInvite();
    inviteService.use(null);
    await authService.signOut();
  });

  it('salva token pendente, pré-preenche e-mail no login e retorna para #/convite/:token após autenticar', async () => {
    const created = await inviteService.create({
      purpose: 'workspace-member',
      resourceId: 'f1',
      resourceName: 'Projeto FZL',
      mode: 'personal',
      invitee: { email: 'bob@fzl.test' },
    });

    // Cria conta prévia para Bob e volta para deslogado
    await authService.signUp({ name: 'Bob', email: 'bob@fzl.test', password: 'password123' });
    await authService.signOut();

    const acceptView = document.createElement('invite-accept-view');
    acceptView.token = created.token;
    document.body.appendChild(acceptView);
    await new Promise((r) => setTimeout(r, 30));
    await acceptView.updateComplete;

    const innerAccept = acceptView.shadowRoot.querySelector('fzl-invite-accept');
    await innerAccept.updateComplete;

    const signInBtn = Array.from(innerAccept.shadowRoot.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Entrar')
    );
    expect(signInBtn).toBeDefined();
    signInBtn.click();

    expect(inviteService.getPendingInvite()?.token).toBe(created.token);
    expect(inviteService.getPendingInvite()?.email).toBe('bob@fzl.test');
    acceptView.remove();

    // Abre AuthView e verifica aviso e pré-preenchimento
    const authEl = document.createElement('auth-view');
    authEl.mode = 'signin';
    document.body.appendChild(authEl);
    await authEl.updateComplete;

    expect(authEl.shadowRoot.querySelector('.invite-banner')).not.toBeNull();
    const emailField = authEl.shadowRoot.querySelector('md-outlined-text-field[name="email"]');
    expect(emailField.value).toBe('bob@fzl.test');

    authEl._navigateAfterAuth();
    expect(decodeURIComponent(window.location.hash)).toBe(`#/convite/${created.token}`);
    authEl.remove();
  });

  it('<invites-view> integra composer + manager para listar, criar e revogar convites autenticados', async () => {
    await authService.signUp({ name: 'Alice', email: 'alice@fzl.test', password: 'password123' });

    const created = await inviteService.create({
      purpose: 'workspace-member',
      resourceId: 'ws-2',
      resourceName: 'Workspace II',
      mode: 'personal',
      invitee: { email: 'carol@fzl.test' },
    });

    const view = document.createElement('invites-view');
    document.body.appendChild(view);
    await new Promise((r) => setTimeout(r, 30));
    await view.updateComplete;

    const composer = view.shadowRoot.querySelector('fzl-invite-composer');
    const manager = view.shadowRoot.querySelector('fzl-invite-manager');
    expect(composer).not.toBeNull();
    expect(manager).not.toBeNull();

    manager.activeTab = 'sent';
    await manager.updateComplete;
    const sentCards = manager.shadowRoot.querySelectorAll('.item-card');
    expect(sentCards.length).toBe(1);
    expect(sentCards[0].textContent).toContain('carol@fzl.test');

    const revokeBtn = Array.from(sentCards[0].querySelectorAll('button')).find((b) =>
      b.textContent.includes('Revogar')
    );
    expect(revokeBtn).toBeDefined();
    revokeBtn.click();
    await new Promise((r) => setTimeout(r, 30));
    await view.updateComplete;

    const updated = await inviteService.resolveToken(created.token);
    expect(updated?.status).toBe('revoked');
    view.remove();
  });
});
