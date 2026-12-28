/**
 * @license
 * FZL Software — Headless Share & Roles Controller (`FzlShareController`)
 */
import { FzlBaseController, type FzlControllerHost } from './base.controller';
import {
  FZL_DEFAULT_SHARE_ROLES,
  type FzlShareCreateLinkInput,
  type FzlShareInviteInput,
  type FzlShareLink,
  type FzlShareMember,
  type FzlSharePersistenceAdapter,
  type FzlSharePolicy,
  type FzlShareRoleDefinition,
  type FzlShareVisibility,
} from '../components/share/share.types';

export interface FzlShareControllerOptions {
  adapter?: FzlSharePersistenceAdapter;
  roles?: FzlShareRoleDefinition[];
  autoLoad?: boolean;
}

function createEmptyPolicy(): FzlSharePolicy {
  return {
    visibility: 'private',
    members: [],
    links: [],
  };
}

/**
 * In-memory persistence adapter useful for prototyping, demos, and unit tests.
 */
export class FzlMemoryShareAdapter implements FzlSharePersistenceAdapter {
  private _policy: FzlSharePolicy;
  private _seq = 1;

  constructor(initialPolicy?: Partial<FzlSharePolicy>) {
    this._policy = {
      ...createEmptyPolicy(),
      ...(initialPolicy || {}),
      members: Array.isArray(initialPolicy?.members) ? [...initialPolicy.members] : [],
      links: Array.isArray(initialPolicy?.links) ? [...initialPolicy.links] : [],
    };
  }

  loadPolicy(): FzlSharePolicy {
    return {
      ...this._policy,
      members: [...this._policy.members],
      links: [...this._policy.links],
    };
  }

  updateVisibility(visibility: FzlShareVisibility): FzlSharePolicy {
    this._policy = {
      ...this._policy,
      visibility,
      updatedAt: new Date().toISOString(),
    };
    return this.loadPolicy();
  }

  inviteMember(input: FzlShareInviteInput): FzlShareMember {
    const now = new Date().toISOString();
    const member: FzlShareMember = {
      id: `member-${this._seq++}`,
      name: (input.name || input.email || input.githubLogin || 'Convidado').trim(),
      email: (input.email || '').trim().toLowerCase(),
      githubLogin: (input.githubLogin || '').trim().replace(/^@+/, '').toLowerCase(),
      role: input.role || 'viewer',
      status: 'pending',
      invitedAt: now,
      updatedAt: now,
    };
    this._policy.members = [...this._policy.members, member];
    this._policy.updatedAt = now;
    return member;
  }

  updateMemberRole(memberId: string, roleId: string): FzlShareMember | null {
    const idx = this._policy.members.findIndex((m) => m.id === memberId);
    if (idx < 0) return null;
    const now = new Date().toISOString();
    const updated: FzlShareMember = {
      ...this._policy.members[idx],
      role: roleId,
      updatedAt: now,
    };
    this._policy.members = this._policy.members.map((m, i) => (i === idx ? updated : m));
    this._policy.updatedAt = now;
    return updated;
  }

  revokeMember(memberId: string): boolean {
    const before = this._policy.members.length;
    this._policy.members = this._policy.members.filter((m) => m.id !== memberId);
    if (this._policy.members.length !== before) {
      this._policy.updatedAt = new Date().toISOString();
      return true;
    }
    return false;
  }

  createShareLink(input: FzlShareCreateLinkInput): FzlShareLink {
    const now = new Date().toISOString();
    const id = `link-${this._seq++}`;
    const link: FzlShareLink = {
      id,
      targetType: input.targetType || 'project',
      targetId: input.targetId || '',
      targetTitle: input.targetTitle || '',
      visibility: input.visibility || 'link_readonly',
      role: input.role || 'viewer',
      provider: 'memory',
      externalId: id,
      url: `#/compartilhado/${encodeURIComponent(input.targetType || 'project')}?id=${encodeURIComponent(id)}`,
      requiresLogin: input.visibility === 'private',
      createdAt: now,
      updatedAt: now,
    };
    this._policy.links = [...this._policy.links, link];
    this._policy.updatedAt = now;
    return link;
  }

  revokeShareLink(linkId: string): boolean {
    const before = this._policy.links.length;
    this._policy.links = this._policy.links.filter((l) => l.id !== linkId);
    if (this._policy.links.length !== before) {
      this._policy.updatedAt = new Date().toISOString();
      return true;
    }
    return false;
  }
}

/**
 * Headless reactive controller that orchestrates share policies, member roles,
 * and share links through any `FzlSharePersistenceAdapter`.
 */
export class FzlShareController extends FzlBaseController {
  private _adapter: FzlSharePersistenceAdapter;
  private _roles: FzlShareRoleDefinition[];
  private _policy: FzlSharePolicy = createEmptyPolicy();
  private _loading = false;
  private _busy = false;
  private _error = '';
  private _unsubscribeAdapter: (() => void) | null = null;
  private _autoLoad: boolean;

  constructor(host?: FzlControllerHost | null, options: FzlShareControllerOptions = {}) {
    super(host);
    this._adapter = options.adapter || new FzlMemoryShareAdapter();
    this._roles = options.roles?.length ? [...options.roles] : [...FZL_DEFAULT_SHARE_ROLES];
    this._autoLoad = options.autoLoad !== false;
    this._bindAdapterSubscription();
  }

  get policy(): FzlSharePolicy {
    return this._policy;
  }

  get members(): FzlShareMember[] {
    return this._policy.members || [];
  }

  get links(): FzlShareLink[] {
    return this._policy.links || [];
  }

  get visibility(): FzlShareVisibility {
    return this._policy.visibility || 'private';
  }

  get roles(): FzlShareRoleDefinition[] {
    return this._roles;
  }

  get loading(): boolean {
    return this._loading;
  }

  get busy(): boolean {
    return this._busy;
  }

  get error(): string {
    return this._error;
  }

  override hostConnected(): void {
    super.hostConnected();
    if (this._autoLoad) {
      void this.refresh();
    }
  }

  override hostDisconnected(): void {
    super.hostDisconnected();
    this._unsubscribeAdapter?.();
    this._unsubscribeAdapter = null;
  }

  private _bindAdapterSubscription(): void {
    this._unsubscribeAdapter?.();
    this._unsubscribeAdapter = null;
    if (typeof this._adapter?.subscribe === 'function') {
      this._unsubscribeAdapter = this._adapter.subscribe(() => {
        void this.refresh();
      });
    }
  }

  setAdapter(adapter: FzlSharePersistenceAdapter, { refresh = true } = {}): this {
    this._adapter = adapter;
    this._bindAdapterSubscription();
    if (refresh) {
      void this.refresh();
    }
    return this;
  }

  setRoles(roles: FzlShareRoleDefinition[]): this {
    if (Array.isArray(roles) && roles.length > 0) {
      this._roles = [...roles];
      this.notifyChange();
    }
    return this;
  }

  getRoleMeta(roleId: string): FzlShareRoleDefinition {
    const key = String(roleId || '').trim().toLowerCase();
    return (
      this._roles.find((r) => r.id.toLowerCase() === key) ||
      this._roles.find((r) => r.id.toLowerCase() === 'viewer') ||
      this._roles[this._roles.length - 1]
    );
  }

  can(roleId: string, permission: string): boolean {
    if (!permission) return false;
    const meta = this.getRoleMeta(roleId);
    return Array.isArray(meta?.permissions) && meta.permissions.includes(permission);
  }

  async refresh(): Promise<FzlSharePolicy> {
    this._loading = true;
    this._error = '';
    this.notifyChange();
    try {
      const loaded = await this._adapter.loadPolicy();
      this._policy = {
        ...createEmptyPolicy(),
        ...(loaded || {}),
        members: Array.isArray(loaded?.members) ? [...loaded.members] : [],
        links: Array.isArray(loaded?.links) ? [...loaded.links] : [],
      };
      this.emitHostEvent('fzl-share-policy-change', { policy: this._policy });
      return this._policy;
    } catch (err) {
      this._error = err instanceof Error ? err.message : String(err);
      this.emitHostEvent('fzl-share-error', { error: this._error });
      return this._policy;
    } finally {
      this._loading = false;
      this.notifyChange();
    }
  }

  async setVisibility(visibility: FzlShareVisibility): Promise<FzlSharePolicy> {
    if (typeof this._adapter.updateVisibility !== 'function') {
      this._policy = { ...this._policy, visibility };
      this.notifyChange();
      return this._policy;
    }
    this._busy = true;
    this._error = '';
    this.notifyChange();
    try {
      const updated = await this._adapter.updateVisibility(visibility);
      this._policy = {
        ...createEmptyPolicy(),
        ...(updated || {}),
        members: Array.isArray(updated?.members) ? [...updated.members] : [],
        links: Array.isArray(updated?.links) ? [...updated.links] : [],
      };
      this.emitHostEvent('fzl-share-policy-change', { policy: this._policy });
      return this._policy;
    } catch (err) {
      this._error = err instanceof Error ? err.message : String(err);
      this.emitHostEvent('fzl-share-error', { error: this._error });
      throw err;
    } finally {
      this._busy = false;
      this.notifyChange();
    }
  }

  async inviteMember(input: FzlShareInviteInput): Promise<FzlShareMember> {
    this._busy = true;
    this._error = '';
    this.notifyChange();
    try {
      const member = await this._adapter.inviteMember(input);
      await this.refresh();
      this.emitHostEvent('fzl-share-member-invited', { member });
      return member;
    } catch (err) {
      this._error = err instanceof Error ? err.message : String(err);
      this.emitHostEvent('fzl-share-error', { error: this._error });
      throw err;
    } finally {
      this._busy = false;
      this.notifyChange();
    }
  }

  async updateMemberRole(memberId: string, roleId: string): Promise<FzlShareMember | null> {
    this._busy = true;
    this._error = '';
    this.notifyChange();
    try {
      const member = await this._adapter.updateMemberRole(memberId, roleId);
      await this.refresh();
      this.emitHostEvent('fzl-share-member-updated', { memberId, roleId, member });
      return member;
    } catch (err) {
      this._error = err instanceof Error ? err.message : String(err);
      this.emitHostEvent('fzl-share-error', { error: this._error });
      throw err;
    } finally {
      this._busy = false;
      this.notifyChange();
    }
  }

  async revokeMember(memberId: string): Promise<boolean> {
    this._busy = true;
    this._error = '';
    this.notifyChange();
    try {
      const ok = await this._adapter.revokeMember(memberId);
      await this.refresh();
      this.emitHostEvent('fzl-share-member-revoked', { memberId, ok });
      return ok;
    } catch (err) {
      this._error = err instanceof Error ? err.message : String(err);
      this.emitHostEvent('fzl-share-error', { error: this._error });
      throw err;
    } finally {
      this._busy = false;
      this.notifyChange();
    }
  }

  async createShareLink(input: FzlShareCreateLinkInput): Promise<FzlShareLink> {
    this._busy = true;
    this._error = '';
    this.notifyChange();
    try {
      const link = await this._adapter.createShareLink(input);
      await this.refresh();
      this.emitHostEvent('fzl-share-link-created', { link });
      return link;
    } catch (err) {
      this._error = err instanceof Error ? err.message : String(err);
      this.emitHostEvent('fzl-share-error', { error: this._error });
      throw err;
    } finally {
      this._busy = false;
      this.notifyChange();
    }
  }

  async revokeShareLink(linkId: string): Promise<boolean> {
    this._busy = true;
    this._error = '';
    this.notifyChange();
    try {
      const ok = await this._adapter.revokeShareLink(linkId);
      await this.refresh();
      this.emitHostEvent('fzl-share-link-revoked', { linkId, ok });
      return ok;
    } catch (err) {
      this._error = err instanceof Error ? err.message : String(err);
      this.emitHostEvent('fzl-share-error', { error: this._error });
      throw err;
    } finally {
      this._busy = false;
      this.notifyChange();
    }
  }
}
