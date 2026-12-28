/**
 * @license
 * FZL Software — Domain-agnostic Sharing, Roles & Access Control Types
 */

export type FzlShareVisibility = 'private' | 'link_readonly' | 'public';

export type FzlShareTargetType = 'project' | 'document' | string;

export interface FzlShareRoleDefinition {
  id: string;
  label: string;
  shortLabel?: string;
  description?: string;
  badgeBg?: string;
  badgeColor?: string;
  canEdit?: boolean;
  isolated?: boolean;
  permissions: string[];
}

export interface FzlShareMember {
  id: string;
  name: string;
  email?: string;
  githubLogin?: string;
  role: string;
  status: 'pending' | 'active';
  invitedAt?: string;
  updatedAt?: string;
}

export interface FzlShareLink {
  id: string;
  targetType: FzlShareTargetType;
  targetId: string;
  targetTitle?: string;
  visibility: FzlShareVisibility;
  role: string;
  provider?: string;
  externalId?: string;
  url: string;
  requiresLogin?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface FzlSharePolicy {
  schema?: string;
  visibility: FzlShareVisibility;
  ownerEmail?: string;
  ownerName?: string;
  updatedAt?: string;
  members: FzlShareMember[];
  links: FzlShareLink[];
}

export interface FzlShareInviteInput {
  name?: string;
  email?: string;
  githubLogin?: string;
  role: string;
}

export interface FzlShareCreateLinkInput {
  targetType: FzlShareTargetType;
  targetId: string;
  targetTitle?: string;
  visibility: FzlShareVisibility;
  role?: string;
  note?: string;
}

/**
 * Abstract persistence adapter implemented by host applications
 * (e.g., GitHub private repo JSON sync, REST API, IndexedDB, Google Drive).
 */
export interface FzlSharePersistenceAdapter {
  loadPolicy(): Promise<FzlSharePolicy> | FzlSharePolicy;
  updateVisibility?(visibility: FzlShareVisibility): Promise<FzlSharePolicy> | FzlSharePolicy;
  inviteMember(input: FzlShareInviteInput): Promise<FzlShareMember> | FzlShareMember;
  updateMemberRole(memberId: string, roleId: string): Promise<FzlShareMember | null> | FzlShareMember | null;
  revokeMember(memberId: string): Promise<boolean> | boolean;
  createShareLink(input: FzlShareCreateLinkInput): Promise<FzlShareLink> | FzlShareLink;
  revokeShareLink(linkId: string): Promise<boolean> | boolean;
  subscribe?(listener: () => void): () => void;
}

export const FZL_DEFAULT_SHARE_ROLES: FzlShareRoleDefinition[] = [
  {
    id: 'owner',
    label: 'Proprietário',
    shortLabel: 'Proprietário',
    description: 'Acesso completo e administração de membros e links.',
    badgeBg: '#ccfbf1',
    badgeColor: '#0f766e',
    canEdit: true,
    isolated: false,
    permissions: ['view_all', 'edit_all', 'manage_members', 'manage_links'],
  },
  {
    id: 'editor',
    label: 'Editor',
    shortLabel: 'Editor',
    description: 'Pode visualizar e editar o conteúdo compartilhado.',
    badgeBg: '#dbeafe',
    badgeColor: '#1d4ed8',
    canEdit: true,
    isolated: false,
    permissions: ['view_all', 'edit_all'],
  },
  {
    id: 'viewer',
    label: 'Somente leitura',
    shortLabel: 'Leitura',
    description: 'Pode visualizar o conteúdo sem realizar alterações.',
    badgeBg: '#f1f5f9',
    badgeColor: '#334155',
    canEdit: false,
    isolated: true,
    permissions: ['view_all'],
  },
];
