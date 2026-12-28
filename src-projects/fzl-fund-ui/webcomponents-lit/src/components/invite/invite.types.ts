/**
 * Standardized User Invitations Types & Pure Helpers for FZL Web Components.
 */

export type FzlInviteMode = 'personal' | 'link';

export type FzlInviteStatus = 'pending' | 'accepted' | 'declined' | 'revoked' | 'expired';

export type FzlInviteChannel = 'copy' | 'whatsapp' | 'telegram' | 'email' | 'qr' | 'native';

export type FzlInviteStrictEmailMatch = 'ignore' | 'warn' | 'block';

export interface FzlInviteRoleOption {
  value: string;
  label?: string;
  labelKey?: string;
  description?: string;
}

export interface FzlInvitePurpose {
  id: string;
  label?: string;
  labelKey?: string;
  description?: string;
  descriptionKey?: string;
  icon?: string;
  roles?: FzlInviteRoleOption[];
  defaultRole?: string;
  requireAuthToAccept?: boolean;
  strictEmailMatch?: FzlInviteStrictEmailMatch;
  allowMultiUse?: boolean;
  defaultTtlHours?: number;
  channels?: FzlInviteChannel[];
  defaultRedirect?: string;
  resolveRedirect?: (invitation: FzlInvitation) => string;
}

export interface FzlInviteUserRef {
  id?: string;
  name?: string;
  email?: string;
  phone?: string;
  userId?: string;
  avatarUrl?: string | null;
}

export interface FzlInvitation {
  id: string;
  token: string;
  purpose: string;
  resourceId?: string;
  resourceName?: string;
  role?: string;
  mode: FzlInviteMode;
  inviter: FzlInviteUserRef;
  invitee?: FzlInviteUserRef;
  message?: string;
  status: FzlInviteStatus;
  maxUses: number;
  usesCount: number;
  createdAt: string;
  expiresAt?: string;
  respondedAt?: string;
  requireAuthToAccept?: boolean;
  strictEmailMatch?: FzlInviteStrictEmailMatch;
  metadata?: Record<string, unknown>;
}

export interface FzlCreateInviteInput {
  purpose: string;
  resourceId?: string;
  resourceName?: string;
  role?: string;
  mode?: FzlInviteMode;
  invitee?: FzlInviteUserRef;
  message?: string;
  maxUses?: number;
  ttlHours?: number;
  requireAuthToAccept?: boolean;
  strictEmailMatch?: FzlInviteStrictEmailMatch;
  metadata?: Record<string, unknown>;
}

export interface FzlInviteAcceptResult {
  invitation: FzlInvitation;
  redirectTo?: string;
}

export interface FzlInviteListFilters {
  purpose?: string;
  status?: FzlInviteStatus | 'all';
}

export interface FzlInviteProvider {
  create(
    input: FzlCreateInviteInput & { inviter: FzlInviteUserRef; token?: string }
  ): Promise<FzlInvitation>;
  resolveToken(token: string): Promise<FzlInvitation | null>;
  accept(params: { token: string; user?: FzlInviteUserRef | null }): Promise<FzlInviteAcceptResult>;
  decline(params: {
    token: string;
    user?: FzlInviteUserRef | null;
    reason?: string;
  }): Promise<FzlInvitation>;
  revoke(params: { id: string; user?: FzlInviteUserRef | null }): Promise<FzlInvitation>;
  resend?(params: { id: string; user?: FzlInviteUserRef | null }): Promise<FzlInvitation>;
  listSent?(params: {
    user?: FzlInviteUserRef | null;
    filters?: FzlInviteListFilters;
  }): Promise<FzlInvitation[]>;
  listReceived?(params: {
    user?: FzlInviteUserRef | null;
    filters?: FzlInviteListFilters;
  }): Promise<FzlInvitation[]>;
  subscribe?(listener: () => void): () => void;
}

export const DEFAULT_INVITE_CHANNELS: FzlInviteChannel[] = [
  'copy',
  'whatsapp',
  'telegram',
  'email',
  'qr',
  'native',
];

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 = typeof btoa === 'function' ? btoa(binary) : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Generates a cryptographically strong URL-safe invite token.
 */
export function generateInviteToken(): string {
  if (typeof crypto !== 'undefined') {
    if (typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      return bytesToBase64Url(bytes);
    }
    if (typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID().replace(/-/g, '');
    }
  }
  return `inv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

/**
 * Builds an invitation acceptance URL for the given token.
 */
export function buildInviteUrl(
  token: string,
  options: { baseUrl?: string; routePrefix?: string } = {}
): string {
  const cleanPrefix = String(options.routePrefix ?? 'convite').replace(/^[/#]+|[/#]+$/g, '') || 'convite';
  const encodedToken = encodeURIComponent(String(token ?? '').trim());
  const hashRoute = `#/${cleanPrefix}/${encodedToken}`;

  if (options.baseUrl) {
    const cleanBase = String(options.baseUrl).replace(/#.*$/, '');
    return `${cleanBase}${hashRoute}`;
  }

  if (typeof window !== 'undefined' && window.location) {
    const origin = window.location.origin && window.location.origin !== 'null' ? window.location.origin : '';
    const pathname = window.location.pathname || '/';
    return `${origin}${pathname}${hashRoute}`;
  }

  return hashRoute;
}

/**
 * Checks whether an invitation has passed its `expiresAt` timestamp.
 */
export function isInvitationExpired(
  invitation: Pick<FzlInvitation, 'status' | 'expiresAt'> | null | undefined,
  now = Date.now()
): boolean {
  if (!invitation) return false;
  if (invitation.status === 'expired') return true;
  if (!invitation.expiresAt) return false;
  const expiresMs = Date.parse(invitation.expiresAt);
  if (Number.isNaN(expiresMs)) return false;
  return expiresMs <= now;
}

/**
 * Computes the effective lifecycle status taking expiry and `maxUses` into account.
 */
export function getEffectiveInvitationStatus(
  invitation: Pick<FzlInvitation, 'status' | 'expiresAt' | 'mode' | 'maxUses' | 'usesCount'> | null | undefined,
  now = Date.now()
): FzlInviteStatus {
  if (!invitation) return 'expired';
  if (invitation.status === 'revoked' || invitation.status === 'declined' || invitation.status === 'accepted') {
    return invitation.status;
  }
  if (isInvitationExpired(invitation, now)) {
    return 'expired';
  }
  if (
    invitation.mode === 'link' &&
    typeof invitation.maxUses === 'number' &&
    invitation.maxUses > 0 &&
    typeof invitation.usesCount === 'number' &&
    invitation.usesCount >= invitation.maxUses
  ) {
    return 'accepted';
  }
  return invitation.status || 'pending';
}

/**
 * Checks whether the signed-in user's email matches a personal invitation's target email.
 */
export function checkInvitationEmailMatch(
  invitation: Pick<FzlInvitation, 'mode' | 'invitee'> | null | undefined,
  userEmail: string | null | undefined
): 'match' | 'mismatch' | 'not-applicable' {
  if (!invitation || invitation.mode !== 'personal') {
    return 'not-applicable';
  }
  const targetEmail = invitation.invitee?.email?.trim().toLowerCase();
  const actualEmail = userEmail?.trim().toLowerCase();
  if (!targetEmail || !actualEmail) {
    return 'not-applicable';
  }
  return targetEmail === actualEmail ? 'match' : 'mismatch';
}

/**
 * Generates sharing target URLs for WhatsApp, Telegram, and Email.
 */
export function buildInviteShareUrls({
  url,
  title = '',
  text = '',
  email = '',
  phone = '',
}: {
  url: string;
  title?: string;
  text?: string;
  email?: string;
  phone?: string;
}): { whatsapp: string; telegram: string; email: string } {
  const message = text ? `${text} ${url}`.trim() : url;
  const digits = String(phone ?? '').replace(/\D+/g, '');
  const whatsapp = digits
    ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
    : `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;
  const telegram = `https://t.me/share/url?url=${encodeURIComponent(url)}${
    text ? `&text=${encodeURIComponent(text)}` : ''
  }`;
  const cleanEmail = String(email ?? '').trim();
  const emailUrl = `mailto:${encodeURIComponent(cleanEmail)}?subject=${encodeURIComponent(
    title || 'Convite'
  )}&body=${encodeURIComponent(text ? `${text}\n\n${url}` : url)}`;

  return { whatsapp, telegram, email: emailUrl };
}

/**
 * Parses an array attribute passed as JSON string or direct array.
 */
export function parseInviteJsonList<T>(raw: string | T[] | null | undefined): T[] {
  if (Array.isArray(raw)) {
    return raw;
  }
  if (typeof raw !== 'string') {
    return [];
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return [];
  }
  try {
    const parsed = JSON.parse(trimmed);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

/**
 * Parses an object attribute passed as JSON string or direct object.
 */
export function parseInviteJsonObject<T extends object>(raw: string | T | null | undefined): T | null {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw;
  }
  if (typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  try {
    const parsed = JSON.parse(trimmed);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as T) : null;
  } catch {
    return null;
  }
}
