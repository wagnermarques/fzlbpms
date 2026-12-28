# Aceitação de Convite (`<fzl-invite-accept>`)

> **Status:** Ready  
> **Category:** System & User Invitations (`system`)  
> **Implementations:**
> - Lit: `<fzl-invite-accept>` (`@fzl/webcomponents-lit/invite-accept`)

---

## 1. Overview & Purpose

`<fzl-invite-accept>` renders an accessible invitation preview and decision card for any `#/convite/:token` landing screen:
- Displays inviter, purpose, target resource, assigned role, personal note, and expiration date.
- Surfaces clear status states (`pending`, `accepted`, `declined`, `revoked`, `expired`).
- Handles authentication handoff (`fzl-invite-auth-request`) when login/signup is required, as well as **guest acceptance** when `require-auth` is false.
- Enforces configurable nominal email mismatch handling (`ignore` | `warn` | `block`) with quick account switching (`fzl-invite-switch-account`).

---

## 2. Usage Examples

```html
<fzl-invite-accept
  token="abc123"
  strict-email-match="warn"
  require-auth
></fzl-invite-accept>
```

---

## 3. Synchronized API Reference (Auto-Generated)

> *The section below is automatically synchronized from source code JSDoc & TypeScript declarations via `npm run docs:sync`. Do not edit manually between the `CEM:START` and `CEM:END` markers.*

<!-- CEM:START -->

### `<fzl-invite-accept>` — Lit (`@fzl/webcomponents-lit`)

Invitation Acceptance & Preview Card Web Component (`<fzl-invite-accept>`).

Renders the details of an invitation, handles expired/revoked/accepted/declined states,
supports optional authentication handoff (`fzl-invite-auth-request`), checks email mismatch
(`ignore` | `warn` | `block`), and allows accepting or declining invitations for any purpose.

#### Attributes & Properties
| Attribute | Property | Type | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `token` | `token` | `string` | `''` | Invitation token to resolve via `provider` when `invitation` is not directly passed |
| `invitation` | `invitation` | `FzlInvitation \| null` | `null` | Resolved invitation object or JSON string |
| `require-auth` | `requireAuth` | `boolean` | `true` | Default requirement for authenticated account when invitation omits `requireAuthToAccept` |
| `strict-email-match` | `strictEmailMatch` | `'ignore' \| 'warn' \| 'block'` | `'warn'` | Email mismatch policy for nominal invites (`'ignore' \| 'warn' \| 'block'`) |
| `loading` | `loading` | `boolean` | `false` | Loading state |
| `busy` | `busy` | `boolean` | `false` | Busy state during accept/decline calls |
| `error` | `error` | `string` | `''` | Explicit error message to display |
| `redirect-to` | `redirectTo` | `string` | `''` | Target URL/hash surfaced after accepting |

#### Events
| Event Name | Detail Type | Description |
| :--- | :--- | :--- |
| `fzl-invite-accept` | `CustomEvent<{ invitation: FzlInvitation; redirectTo?: string }>` | Dispatched when the user accepts the invite |
| `fzl-invite-decline` | `CustomEvent<{ invitation: FzlInvitation }>` | Dispatched when the user declines the invite |
| `fzl-invite-auth-request` | `CustomEvent<{ mode: 'signin' \| 'signup'; token: string; email?: string }>` | Dispatched when unauthenticated user clicks Sign in / Create account |
| `fzl-invite-switch-account` | `CustomEvent<{ token: string; expectedEmail?: string; currentEmail?: string }>` | Dispatched when the user requests to switch account |
| `fzl-invite-open-resource` | `CustomEvent<{ invitation: FzlInvitation; redirectTo: string }>` | Dispatched when the user clicks Open destination after accepting |
| `fzl-invite-error` | `CustomEvent<{ message: string; error?: unknown }>` | Dispatched on resolution/accept/decline error |

#### CSS Shadow Parts (`::part`)
| Part Name | Description |
| :--- | :--- |
| `container` | Outer invite card element |
| `header` | Header showing title and status badge |
| `details` | Key/value metadata description list |
| `notice` | Notice/warning callout banner |
| `actions` | Action buttons footer |

<!-- CEM:END -->

---

## 4. Related Documentation

- [ADR-011: Opt-In Multi-Purpose User Invitations Architecture](../architecture/011-user-invitations-opt-in-architecture.md)
- [User Invitations — AppShell & Web Components Integration Guide](../guides/user-invitations.md)
- [`FzlInviteController` — Reactive Controller Docs](../controllers/invite.md)
- [`<fzl-invite-composer>` — Invitation Composer](./invite-composer.md)
- [`<fzl-invite-manager>` — Sent & Received Dashboard](./invite-manager.md)
