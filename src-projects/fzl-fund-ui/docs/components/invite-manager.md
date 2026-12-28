# Gerenciador de Convites (`<fzl-invite-manager>`)

> **Status:** Ready  
> **Category:** System & User Invitations (`system`)  
> **Implementations:**
> - Lit: `<fzl-invite-manager>` (`@fzl/webcomponents-lit/invite-manager`)

---

## 1. Overview & Purpose

`<fzl-invite-manager>` provides a tabbed **Received / Sent** inbox and outbox for managing invitations across all registered application purposes:
- Pending count badges on both **Received** and **Sent** tabs.
- Status (`all`, `pending`, `accepted`, `declined`, `revoked`, `expired`) and purpose filters.
- Action controls for Accept, Decline, Open, Copy Link, Resend, and Revoke.
- Works both directly bound to a `FzlInviteProvider` or as a controlled presentation component.

---

## 2. Usage Examples

```html
<fzl-invite-manager active-tab="received" status-filter="all" show-new-button></fzl-invite-manager>
```

---

## 3. Synchronized API Reference (Auto-Generated)

> *The section below is automatically synchronized from source code JSDoc & TypeScript declarations via `npm run docs:sync`. Do not edit manually between the `CEM:START` and `CEM:END` markers.*

<!-- CEM:START -->

### `<fzl-invite-manager>` — Lit (`@fzl/webcomponents-lit`)

Received & Sent Invitations Dashboard Web Component (`<fzl-invite-manager>`).

Manages incoming and outgoing invitations across any registered purposes,
featuring pending badges, status/purpose filtering, Accept/Decline actions,
and Copy Link / Resend / Revoke management.

#### Attributes & Properties
| Attribute | Property | Type | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `active-tab` | `activeTab` | `'received' \| 'sent'` | `'received'` | Active tab (`'received' \| 'sent'`) |
| `received` | `received` | `FzlInvitation[]` | `[]` | Received invitations array or JSON string |
| `sent` | `sent` | `FzlInvitation[]` | `[]` | Sent invitations array or JSON string |
| `purposes` | `purposes` | `FzlInvitePurpose[]` | `[]` | Purpose metadata definitions used for filter labels |
| `status-filter` | `statusFilter` | `'all' \| 'pending' \| 'accepted' \| 'declined' \| 'revoked' \| 'expired'` | `'all'` | Status filter (`'all' \| 'pending' \| 'accepted' \| 'declined' \| 'revoked' \| 'expired'`) |
| `purpose-filter` | `purposeFilter` | `string` | `''` | Optional purpose filter |
| `show-new-button` | `showNewButton` | `boolean` | `true` | Shows "New invite" trigger button |
| `loading` | `loading` | `boolean` | `false` | Loading state |
| `base-url` | `baseUrl` | `string` | `''` | Base URL for copied invite links |

#### Events
| Event Name | Detail Type | Description |
| :--- | :--- | :--- |
| `fzl-invite-accept` | `CustomEvent<{ invitation: FzlInvitation }>` | Dispatched when accepting a received invite |
| `fzl-invite-decline` | `CustomEvent<{ invitation: FzlInvitation }>` | Dispatched when declining a received invite |
| `fzl-invite-revoke` | `CustomEvent<{ invitation: FzlInvitation }>` | Dispatched when revoking a sent invite |
| `fzl-invite-resend` | `CustomEvent<{ invitation: FzlInvitation }>` | Dispatched when resending a sent invite |
| `fzl-invite-copy-link` | `CustomEvent<{ invitation: FzlInvitation; url: string }>` | Dispatched when copying an invite URL |
| `fzl-invite-open` | `CustomEvent<{ invitation: FzlInvitation }>` | Dispatched when opening an accepted or previewed invite |
| `fzl-invite-new` | `CustomEvent<void>` | Dispatched when the "New invite" button is clicked |
| `fzl-invite-error` | `CustomEvent<{ message: string; error?: unknown }>` | Dispatched when a provider action fails |

#### CSS Shadow Parts (`::part`)
| Part Name | Description |
| :--- | :--- |
| `container` | Outer dashboard wrapper |
| `tabs` | Tab strip (`Received` / `Sent`) |
| `filters` | Status and purpose filter controls |
| `list` | Invitation items list |
| `item` | Individual invitation card row |

<!-- CEM:END -->

---

## 4. Related Documentation

- [ADR-011: Opt-In Multi-Purpose User Invitations Architecture](../architecture/011-user-invitations-opt-in-architecture.md)
- [User Invitations — AppShell & Web Components Integration Guide](../guides/user-invitations.md)
- [`FzlInviteController` — Reactive Controller Docs](../controllers/invite.md)
- [`<fzl-invite-composer>` — Invitation Composer](./invite-composer.md)
- [`<fzl-invite-accept>` — Acceptance Card](./invite-accept.md)
