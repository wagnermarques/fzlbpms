/**
 * @license
 * FZL Software — FzlInviteController
 * Reactive / Headless Controller for standardized, multi-purpose user invitations.
 */
import { FzlBaseController, type FzlControllerHost } from './base.controller';
import {
  buildInviteShareUrls,
  buildInviteUrl,
  generateInviteToken,
  getEffectiveInvitationStatus,
  type FzlCreateInviteInput,
  type FzlInvitation,
  type FzlInviteAcceptResult,
  type FzlInviteChannel,
  type FzlInviteListFilters,
  type FzlInviteProvider,
  type FzlInvitePurpose,
  type FzlInviteUserRef,
} from '../components/invite/invite.types';

export interface FzlInviteControllerOptions {
  provider?: FzlInviteProvider | null;
  purposes?: FzlInvitePurpose[] | Record<string, Omit<FzlInvitePurpose, 'id'> & { id?: string }>;
  currentUser?: FzlInviteUserRef | null;
  baseUrl?: string;
  routePrefix?: string;
}

export function normalizeInvitePurposes(
  purposes: FzlInviteControllerOptions['purposes']
): FzlInvitePurpose[] {
  if (!purposes) return [];
  if (Array.isArray(purposes)) {
    return purposes.filter((p): p is FzlInvitePurpose => Boolean(p && p.id));
  }
  return Object.entries(purposes).map(([id, cfg]) => ({
    ...cfg,
    id: cfg?.id || id,
  }));
}

/**
 * Headless / Lit Reactive Controller managing multi-purpose invitation creation,
 * token resolution, acceptance/decline/revocation, sent/received lists, and sharing.
 */
export class FzlInviteController extends FzlBaseController {
  provider: FzlInviteProvider | null = null;
  purposes: FzlInvitePurpose[] = [];
  currentUser: FzlInviteUserRef | null = null;
  baseUrl = '';
  routePrefix = 'convite';

  sent: FzlInvitation[] = [];
  received: FzlInvitation[] = [];
  activeInvitation: FzlInvitation | null = null;
  lastCreated: FzlInvitation | null = null;
  loading = false;
  busy = false;
  error = '';

  private _unsubProvider: (() => void) | null = null;

  constructor(host?: FzlControllerHost | null, options: FzlInviteControllerOptions = {}) {
    super(host);
    this.configure(options);
  }

  configure(options: FzlInviteControllerOptions = {}): void {
    if ('purposes' in options) {
      this.purposes = normalizeInvitePurposes(options.purposes);
    }
    if ('currentUser' in options) {
      this.currentUser = options.currentUser ?? null;
    }
    if (options.baseUrl !== undefined) {
      this.baseUrl = options.baseUrl;
    }
    if (options.routePrefix !== undefined) {
      this.routePrefix = options.routePrefix || 'convite';
    }
    if ('provider' in options && options.provider !== this.provider) {
      this._unsubProvider?.();
      this._unsubProvider = null;
      this.provider = options.provider ?? null;
      if (this.connected && this.provider?.subscribe) {
        this._unsubProvider = this.provider.subscribe(() => {
          void this.refreshLists();
        });
      }
    }
    this.notifyChange();
  }

  override hostConnected(): void {
    super.hostConnected();
    if (!this._unsubProvider && this.provider?.subscribe) {
      this._unsubProvider = this.provider.subscribe(() => {
        void this.refreshLists();
      });
    }
  }

  override hostDisconnected(): void {
    this._unsubProvider?.();
    this._unsubProvider = null;
    super.hostDisconnected();
  }

  setCurrentUser(user: FzlInviteUserRef | null): void {
    this.currentUser = user;
    this.notifyChange();
  }

  getPurposesList(): FzlInvitePurpose[] {
    return this.purposes;
  }

  getPurpose(id: string): FzlInvitePurpose | undefined {
    return this.purposes.find((p) => p.id === id);
  }

  buildUrl(token: string): string {
    return buildInviteUrl(token, {
      baseUrl: this.baseUrl || undefined,
      routePrefix: this.routePrefix,
    });
  }

  protected resolveRedirect(invitation: FzlInvitation): string | undefined {
    const purpose = this.getPurpose(invitation.purpose);
    if (purpose?.resolveRedirect) {
      return purpose.resolveRedirect(invitation);
    }
    return purpose?.defaultRedirect;
  }

  async createInvite(input: FzlCreateInviteInput): Promise<FzlInvitation> {
    const purpose = this.getPurpose(input.purpose);
    const mode = input.mode ?? 'personal';
    const inviter = this.currentUser ?? { id: 'local-user', name: 'Usuário' };
    const normalizedInput: FzlCreateInviteInput = {
      ...input,
      mode,
      role: input.role ?? purpose?.defaultRole,
      ttlHours: input.ttlHours ?? purpose?.defaultTtlHours ?? 72,
      maxUses: input.maxUses ?? (mode === 'link' ? (purpose?.allowMultiUse ? 0 : 1) : 1),
      requireAuthToAccept:
        input.requireAuthToAccept ?? purpose?.requireAuthToAccept ?? true,
      strictEmailMatch:
        input.strictEmailMatch ?? purpose?.strictEmailMatch ?? 'warn',
    };

    this.busy = true;
    this.error = '';
    this.notifyChange();

    try {
      let created: FzlInvitation;
      if (this.provider) {
        created = await this.provider.create({
          ...normalizedInput,
          inviter,
        });
      } else {
        const now = Date.now();
        const ttlHours = normalizedInput.ttlHours ?? 72;
        created = {
          id: `inv_${now.toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
          token: generateInviteToken(),
          purpose: normalizedInput.purpose,
          resourceId: normalizedInput.resourceId,
          resourceName: normalizedInput.resourceName,
          role: normalizedInput.role,
          mode,
          inviter,
          invitee: normalizedInput.invitee,
          message: normalizedInput.message,
          status: 'pending',
          maxUses: normalizedInput.maxUses ?? 1,
          usesCount: 0,
          createdAt: new Date(now).toISOString(),
          expiresAt:
            ttlHours > 0 ? new Date(now + ttlHours * 3600 * 1000).toISOString() : undefined,
          requireAuthToAccept: normalizedInput.requireAuthToAccept,
          strictEmailMatch: normalizedInput.strictEmailMatch,
          metadata: normalizedInput.metadata,
        };
      }

      this.lastCreated = created;
      if (!this.provider) {
        this.sent = [created, ...this.sent];
      }
      this.emitHostEvent('fzl-invite-created', {
        invitation: created,
        url: this.buildUrl(created.token),
      });
      return created;
    } catch (err: unknown) {
      this.error = err instanceof Error ? err.message : String(err);
      this.emitHostEvent('fzl-invite-error', { action: 'create', message: this.error, error: err });
      throw err;
    } finally {
      this.busy = false;
      this.notifyChange();
    }
  }

  async resolveToken(token: string): Promise<FzlInvitation | null> {
    this.loading = true;
    this.error = '';
    this.notifyChange();

    try {
      if (!this.provider) {
        return this.activeInvitation;
      }
      const resolved = await this.provider.resolveToken(token);
      this.activeInvitation = resolved
        ? { ...resolved, status: getEffectiveInvitationStatus(resolved) }
        : null;
      return this.activeInvitation;
    } catch (err: unknown) {
      this.error = err instanceof Error ? err.message : String(err);
      this.emitHostEvent('fzl-invite-error', { action: 'resolve', message: this.error, error: err });
      return null;
    } finally {
      this.loading = false;
      this.notifyChange();
    }
  }

  async acceptInvite(token: string): Promise<FzlInviteAcceptResult | null> {
    if (!this.provider) return null;
    this.busy = true;
    this.error = '';
    this.notifyChange();

    try {
      const result = await this.provider.accept({ token, user: this.currentUser });
      const redirectTo = result.redirectTo ?? this.resolveRedirect(result.invitation);
      this.activeInvitation = result.invitation;
      this.emitHostEvent('fzl-invite-accepted', {
        invitation: result.invitation,
        redirectTo,
      });
      return { invitation: result.invitation, redirectTo };
    } catch (err: unknown) {
      this.error = err instanceof Error ? err.message : String(err);
      this.emitHostEvent('fzl-invite-error', { action: 'accept', message: this.error, error: err });
      throw err;
    } finally {
      this.busy = false;
      this.notifyChange();
    }
  }

  async declineInvite(token: string, reason?: string): Promise<FzlInvitation | null> {
    if (!this.provider) return null;
    this.busy = true;
    this.error = '';
    this.notifyChange();

    try {
      const declined = await this.provider.decline({ token, user: this.currentUser, reason });
      this.activeInvitation = declined;
      this.emitHostEvent('fzl-invite-declined', { invitation: declined, reason });
      return declined;
    } catch (err: unknown) {
      this.error = err instanceof Error ? err.message : String(err);
      this.emitHostEvent('fzl-invite-error', { action: 'decline', message: this.error, error: err });
      throw err;
    } finally {
      this.busy = false;
      this.notifyChange();
    }
  }

  async revokeInvite(id: string): Promise<FzlInvitation | null> {
    if (!this.provider) return null;
    this.busy = true;
    this.error = '';
    this.notifyChange();

    try {
      const revoked = await this.provider.revoke({ id, user: this.currentUser });
      this.sent = this.sent.map((item) => (item.id === revoked.id ? revoked : item));
      this.emitHostEvent('fzl-invite-revoked', { invitation: revoked });
      return revoked;
    } catch (err: unknown) {
      this.error = err instanceof Error ? err.message : String(err);
      this.emitHostEvent('fzl-invite-error', { action: 'revoke', message: this.error, error: err });
      throw err;
    } finally {
      this.busy = false;
      this.notifyChange();
    }
  }

  async resendInvite(id: string): Promise<FzlInvitation | null> {
    if (!this.provider?.resend) return null;
    this.busy = true;
    this.error = '';
    this.notifyChange();

    try {
      const updated = await this.provider.resend({ id, user: this.currentUser });
      this.sent = this.sent.map((item) => (item.id === updated.id ? updated : item));
      this.emitHostEvent('fzl-invite-resent', { invitation: updated });
      return updated;
    } catch (err: unknown) {
      this.error = err instanceof Error ? err.message : String(err);
      this.emitHostEvent('fzl-invite-error', { action: 'resend', message: this.error, error: err });
      throw err;
    } finally {
      this.busy = false;
      this.notifyChange();
    }
  }

  async refreshLists(filters: FzlInviteListFilters = {}): Promise<void> {
    if (!this.provider) return;
    this.loading = true;
    this.notifyChange();

    try {
      const [sent, received] = await Promise.all([
        this.provider.listSent ? this.provider.listSent({ user: this.currentUser, filters }) : Promise.resolve([]),
        this.provider.listReceived
          ? this.provider.listReceived({ user: this.currentUser, filters })
          : Promise.resolve([]),
      ]);
      this.sent = sent;
      this.received = received;
    } catch (err: unknown) {
      this.error = err instanceof Error ? err.message : String(err);
      this.emitHostEvent('fzl-invite-error', { action: 'list', message: this.error, error: err });
    } finally {
      this.loading = false;
      this.notifyChange();
    }
  }

  async shareInvite(
    invitation: FzlInvitation,
    channel: FzlInviteChannel,
    options: { title?: string; text?: string } = {}
  ): Promise<boolean> {
    const url = this.buildUrl(invitation.token);
    const title = options.title || invitation.resourceName || invitation.purpose;
    const text = options.text || invitation.message || '';

    this.emitHostEvent('fzl-invite-share', { invitation, channel, url });

    if (channel === 'copy') {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(url);
          return true;
        } catch {
          return false;
        }
      }
      return false;
    }

    if (channel === 'native') {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          await navigator.share({ title, text, url });
          return true;
        } catch {
          return false;
        }
      }
      return false;
    }

    if (channel === 'qr') {
      return true;
    }

    const urls = buildInviteShareUrls({
      url,
      title,
      text,
      email: invitation.invitee?.email,
      phone: invitation.invitee?.phone,
    });
    const targetUrl = urls[channel as 'whatsapp' | 'telegram' | 'email'];
    if (targetUrl && typeof window !== 'undefined' && typeof window.open === 'function') {
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
      return true;
    }
    return false;
  }
}
