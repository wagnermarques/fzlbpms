# Compositor de Convites (`<fzl-invite-composer>`)

> **Status:** Ready  
> **Category:** System & User Invitations (`system`)  
> **Implementations:**
> - Lit: `<fzl-invite-composer>` (`@fzl/webcomponents-lit/invite-composer`)

---

## 1. Overview & Purpose

`<fzl-invite-composer>` standardizes inviting another user across any application purpose (workspace membership, document review, WebRTC call room, event access, etc.).

It supports:
- **Nominal personal invites** (`mode="personal"`) with optional recipient lookup via `<fzl-contact-picker>` (W3C Contact Picker API / vCard `.vcf` / manual entry).
- **Shareable open links** (`mode="link"`) supporting single-use or multi-use limits (`maxUses`) and optional guest acceptance without login (`requireAuthToAccept = false`).
- **Offline CSP-safe QR Code SVG** generated completely client-side via `generateQrMatrix()` without leaking invite tokens to third-party servers.
- **Sharing channels:** Copy link, WhatsApp, Telegram, Email, QR Code toggle, and Web Share API (`navigator.share`).

---

## 2. Usage Examples

```html
<fzl-invite-composer
  id="composer"
  purpose="workspace-member"
  resource-id="ws-42"
  resource-name="Fundo Alpha Multiestratégia"
  show-qr
></fzl-invite-composer>

<script type="module">
  import '@fzl/webcomponents-lit/invite-composer';
  import { inviteService } from 'fzl-fund-appshell--lit';

  const composer = document.getElementById('composer');
  composer.purposes = inviteService.getPurposes();
  composer.provider = inviteService.getProvider();
</script>
```

---

## 3. Synchronized API Reference (Auto-Generated)

> *The section below is automatically synchronized from source code JSDoc & TypeScript declarations via `npm run docs:sync`. Do not edit manually between the `CEM:START` and `CEM:END` markers.*

<!-- CEM:START -->

### `<fzl-invite-composer>` — Lit (`@fzl/webcomponents-lit`)

Multi-purpose User Invitation Composer Web Component (`<fzl-invite-composer>`).

Allows apps using the AppShell (or standalone pages) to create personal nominal
invites or single/multi-use shareable invite links with role selection, expiration,
`<fzl-contact-picker>` integration, WhatsApp/Telegram/Email/Web Share actions,
and an offline CSP-safe client-side QR Code SVG.

#### Attributes & Properties
| Attribute | Property | Type | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `purpose` | `purpose` | `string` | `''` | Default or locked purpose identifier (e.g. 'workspace-member', 'webrtc-call') |
| `lock-purpose` | `lockPurpose` | `boolean` | `false` | Prevents switching `purpose` when opened from a specific resource context |
| `purposes` | `purposes` | `FzlInvitePurpose[]` | `[]` | Purpose definitions array or JSON array string |
| `resource-id` | `resourceId` | `string` | `''` | Target resource ID (room ID, document ID, workspace ID, etc.) |
| `resource-name` | `resourceName` | `string` | `''` | Human-readable target resource name displayed to the invitee |
| `mode` | `mode` | `'personal' \| 'link'` | `'personal'` | Invitation delivery mode (`'personal' \| 'link'`) |
| `allow-mode-switch` | `allowModeSwitch` | `boolean` | `true` | Allows switching between personal invite and shareable link modes |
| `allow-multi-use` | `allowMultiUse` | `boolean` | `true` | Enables choosing multi-use links when `mode="link"` |
| `allow-contact-picker` | `allowContactPicker` | `boolean` | `true` | Enables inline `<fzl-contact-picker>` selection for personal invites |
| `show-qr` | `showQr` | `boolean` | `true` | Shows QR Code immediately once an invite link is created |
| `channels` | `channels` | `string` | `'copy,whatsapp,telegram,email,qr,native'` | Enabled sharing channels (`'copy,whatsapp,telegram,email,qr,native'`) |
| `base-url` | `baseUrl` | `string` | `''` | Base URL used when building `#/convite/:token` share links |
| `disabled` | `disabled` | `boolean` | `false` | Disables interaction |

#### Events
| Event Name | Detail Type | Description |
| :--- | :--- | :--- |
| `fzl-invite-created` | `CustomEvent<{ invitation: FzlInvitation; url: string }>` | Dispatched when an invite is generated |
| `fzl-invite-share` | `CustomEvent<{ invitation: FzlInvitation; channel: FzlInviteChannel; url: string }>` | Dispatched when a share action is clicked |
| `fzl-invite-error` | `CustomEvent<{ message: string; error?: unknown }>` | Dispatched when validation or provider creation fails |

#### CSS Shadow Parts (`::part`)
| Part Name | Description |
| :--- | :--- |
| `container` | Outer composer card container |
| `header` | Header row with title and mode toggle |
| `form` | Invitation form element |
| `share-panel` | Result panel showing link, share buttons, and QR code |
| `qr-code` | Rendered SVG QR Code element |

<!-- CEM:END -->

---

## 4. Related Documentation

- [ADR-011: Opt-In Multi-Purpose User Invitations Architecture](../architecture/011-user-invitations-opt-in-architecture.md)
- [User Invitations — AppShell & Web Components Integration Guide](../guides/user-invitations.md)
- [`FzlInviteController` — Reactive Controller Docs](../controllers/invite.md)
- [`<fzl-invite-accept>` — Acceptance Card](./invite-accept.md)
- [`<fzl-invite-manager>` — Sent & Received Dashboard](./invite-manager.md)
