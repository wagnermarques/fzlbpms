# User Invitations — AppShell & Web Components Integration Guide

This guide explains how consuming applications opt in to the standardized **User Invitations** infrastructure provided by `fzl-fund-appshell--lit` and `@fzl/webcomponents-lit`, define domain purposes (workspaces, document review, WebRTC call rooms, collaborative tasks/events, etc.), integrate a REST or custom backend, and embed invite UI components in feature pages.

> **Architecture background:** See [ADR-011: Opt-In Multi-Purpose User Invitations Architecture](../architecture/011-user-invitations-opt-in-architecture.md).

---

## 1. Quick Start (Opting In)

Invitations are **disabled by default** (`invites.enabled = false`). Enable them in two places: declarative values in `appshell.config.js` and runtime callbacks/providers in `createAppShell()`.

### 1.1 Declarative Values (`appshell.config.js`)

Only static, JSON-serializable configuration belongs in `appshell.config.js` (no functions or secrets):

```js
// appshell.config.js
import { defineAppShellConfig } from 'fzl-fund-appshell--lit/config'

export default defineAppShellConfig({
  title: 'My Collaborative App',
  backends: {
    api: { url: 'https://api.example.com', auth: 'bearer', health: '/health' },
  },
  invites: {
    enabled: true,
    backend: 'api',          // omit to use offline localInviteProvider for dev/demos
    basePath: '/invites',    // overridable via VITE_APPSHELL_INVITES_BASE_PATH
    routePrefix: 'convite',  // share URLs resolve to #/convite/:token
    defaultTtlHours: 72,
    allowMultiUseLinks: true,
    channels: ['copy', 'whatsapp', 'telegram', 'email', 'qr', 'native'],
    showInDrawer: true,
    notifyOnReceive: true,
    strictEmailMatch: 'warn',
  },
})
```

### 1.2 Domain Purposes & Runtime Hooks (`main.js`)

Define domain purposes, role options, redirect resolvers, and shell lifecycle handlers in `createAppShell()`:

```js
// main.js
import { createAppShell } from 'fzl-fund-appshell--lit'

createAppShell({
  mount: '#app',
  invites: {
    enabled: true,
    purposes: {
      'workspace-member': {
        label: 'Workspace Member', // or labelKey: 'myApp.invites.workspaceMember'
        description: 'Invite a teammate to collaborate inside a workspace.',
        icon: 'group_add',
        roles: [
          { value: 'viewer', label: 'Viewer' },
          { value: 'editor', label: 'Editor' },
          { value: 'admin', label: 'Administrator' },
        ],
        defaultRole: 'editor',
        requireAuthToAccept: true,
        strictEmailMatch: 'warn',
        resolveRedirect: (inv) => `#/workspaces/${inv.resourceId || ''}`,
      },
      'webrtc-call': {
        label: 'Video / Audio Call Room',
        icon: 'video_call',
        requireAuthToAccept: false, // guest link acceptance without login
        allowMultiUse: true,
        defaultTtlHours: 2,
        channels: ['copy', 'whatsapp', 'telegram', 'qr', 'native'],
        resolveRedirect: (inv) => `#/call/${encodeURIComponent(inv.resourceId || 'room')}`,
      },
    },
    onAccept: async ({ invitation, user, redirectTo }) => {
      console.log('Accepted invite:', invitation.id, 'by:', user?.email, '->', redirectTo)
    },
  },
  on: {
    'invite:accepted': ({ invitation, redirectTo }) => {
      console.log('Shell invite accepted:', invitation.purpose, redirectTo)
    },
  },
})
```

> **Important:** Role entries inside `purposes.<id>.roles` use `{ value, label?, labelKey?, description? }` — `value` is required and validated by `validateInvites()`.

---

## 2. Configuration Reference

### 2.1 Build-Time Options (`appshell.config.js` & `createAppShell`)

Validated by `validateInvites()` in [`appshell-lit/src/app-config.js`](../../appshell-lit/src/app-config.js):

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `enabled` | `boolean` | `false` (`true` when `invites` object is passed) | Turns invitation routes, drawer shortcut, and service on/off. |
| `backend` | `string` | `''` | Name of a declared entry in `backends` (auto-wires `createRestInviteProvider`). Leave empty to use `localInviteProvider`. |
| `basePath` | `string` | `'/invites'` | API base path (must start with `/`). Overridable via `VITE_APPSHELL_INVITES_BASE_PATH`. |
| `routePrefix` | `string` | `'convite'` | Hash route prefix used by `buildInviteUrl()`. |
| `defaultTtlHours` | `number` | `72` | Default invitation expiration window (positive number). |
| `allowMultiUseLinks` | `boolean` | `true` | Allows creating multi-use shareable links in `<invites-view>`. |
| `channels` | `string[]` | `['copy','whatsapp','telegram','email','qr','native']` | Enabled sharing channels globally. |
| `showInDrawer` | `boolean` | `true` | Shows the **Invites** item under the Account section when signed in. |
| `notifyOnReceive` | `boolean` | `true` | Creates in-app bell notifications when local personal invites are created or accepted. |
| `strictEmailMatch` | `'ignore' \| 'warn' \| 'block'` | `'warn'` | Default nominal invite email-matching policy on acceptance. |
| `purposes` | `Record<string, object>` | `{}` | Map of purpose ID to purpose configuration (`FzlInvitePurpose`). |

### 2.2 Runtime-Only Options (`createAppShell()`)

These options are rejected in `appshell.config.js` (because functions/instances cannot be serialized by Vite) and must be passed to `createAppShell({ invites })`:

| Option | Type | Description |
| :--- | :--- | :--- |
| `provider` | `FzlInviteProvider` | Custom provider instance overriding both `localInviteProvider` and `createRestInviteProvider`. |
| `onCreate` | `({ invitation, url, user }) => void \| Promise<void>` | Hook invoked after `inviteService.create()` succeeds. |
| `onAccept` | `({ invitation, user, redirectTo }) => void \| Promise<void>` | Hook invoked after `inviteService.accept()` succeeds. |
| `onDecline` | `({ invitation, user, reason }) => void \| Promise<void>` | Hook invoked after `inviteService.decline()` succeeds. |

### 2.3 Per-Purpose Options (`invites.purposes.<id>`)

| Option | Type | Description |
| :--- | :--- | :--- |
| `id` | `string` | Optional override; defaults to the map key. |
| `label` / `labelKey` | `string` | Plain display label or i18n key resolved via `i18nService.t()`. |
| `description` / `descriptionKey` | `string` | Optional description or i18n key shown in the composer. |
| `icon` | `string` | Optional Material icon name. |
| `roles` | `{ value: string; label?: string; labelKey?: string; description?: string }[]` | Optional selectable roles shown in `<fzl-invite-composer>`. |
| `defaultRole` | `string` | Preselected role `value` for new invites of this purpose. |
| `requireAuthToAccept` | `boolean` | Default `true`. Set `false` for guest-accessible open links. |
| `strictEmailMatch` | `'ignore' \| 'warn' \| 'block'` | Overrides global `strictEmailMatch` for this purpose. |
| `allowMultiUse` | `boolean` | Controls default multi-use link behavior when `mode === 'link'`. |
| `defaultTtlHours` | `number` | Overrides global `defaultTtlHours` for this purpose. |
| `channels` | `FzlInviteChannel[]` | Subsets allowed sharing channels for this purpose. |
| `defaultRedirect` | `string` | Static hash/URL destination after acceptance (usable in `appshell.config.js`). |
| `resolveRedirect` | `(invitation) => string` | Runtime function computing destination URL/hash from the accepted invite (runtime only). |

---

## 3. Providers & Backend REST Contract

### 3.1 Built-in Local Provider (`localInviteProvider`)

When neither `invites.provider` nor `invites.backend` is supplied, `inviteService` uses `localInviteProvider` ([`invite-service.js`](../../appshell-lit/src/services/invite-service.js)):
- Persists invitation records in `localStorage` under the prefixed key `invites:records` (via `storageKey()`).
- Synchronizes changes across open browser tabs via `window` `storage` events.
- Stores unauthenticated auth-handoff state in `sessionStorage` (`invites:pending`, 2-hour TTL).
- Enforces `expiresAt`, `status` transitions, `requireAuthToAccept`, `strictEmailMatch === 'block'`, and `maxUses` caps locally so demos work completely offline.

### 3.2 REST Provider Contract (`createRestInviteProvider`)

Configuring `invites: { enabled: true, backend: 'api', basePath: '/invites' }` automatically creates `createRestInviteProvider({ backendName: 'api', basePath: '/invites' })` backed by `backendService` (with automatic `Bearer` token injection and 401/health handling).

Your backend must expose these endpoints under `{basePath}`:

| Method | Path | Request Payload / Query | Expected JSON Response |
| :--- | :--- | :--- | :--- |
| `POST` | `{basePath}` | `FzlCreateInviteInput & { inviter, ... }` | `FzlInvitation` |
| `GET` | `{basePath}/token/:token` | Path param `:token` (URL-encoded) | `FzlInvitation \| null` |
| `POST` | `{basePath}/token/:token/accept` | `{ user }` | `{ invitation: FzlInvitation, redirectTo?: string }` |
| `POST` | `{basePath}/token/:token/decline` | `{ user, reason? }` | `FzlInvitation` |
| `POST` | `{basePath}/:id/revoke` | `{ user }` | `FzlInvitation` |
| `POST` | `{basePath}/:id/resend` | `{ user }` | `FzlInvitation` |
| `GET` | `{basePath}/sent` | Query params `{ purpose?, status? }` | `FzlInvitation[]` |
| `GET` | `{basePath}/received` | Query params `{ purpose?, status? }` | `FzlInvitation[]` |

### 3.3 Writing a Custom Provider

For Firebase, Supabase, GraphQL, or custom SDKs, pass `invites.provider` to `createAppShell()`. Five methods are required; four are optional:

```js
import { createAppShell } from 'fzl-fund-appshell--lit'

const supabaseInviteProvider = {
  // Required
  async create(input) { /* insert row & return FzlInvitation */ },
  async resolveToken(token) { /* fetch by token, return FzlInvitation | null */ },
  async accept({ token, user }) { /* validate + mark accepted, return { invitation, redirectTo? } */ },
  async decline({ token, user, reason }) { /* mark declined, return FzlInvitation */ },
  async revoke({ id, user }) { /* mark revoked, return FzlInvitation */ },

  // Optional (used by <fzl-invite-manager> when implemented)
  async resend({ id, user }) { /* extend TTL & resend notification/email */ },
  async listSent({ user, filters }) { /* return FzlInvitation[] */ },
  async listReceived({ user, filters }) { /* return FzlInvitation[] */ },
  subscribe(listener) {
    /* subscribe to realtime updates and return unsubscribe () => void */
    return () => {}
  },
}

createAppShell({
  invites: {
    enabled: true,
    provider: supabaseInviteProvider,
    purposes: { /* ... */ },
  },
})
```

---

## 4. Embedding Invite Components in Feature Views

While the AppShell provides a full `#/convites` dashboard automatically, most applications also embed invite widgets inside specific resource screens (e.g., inside a Workspace Settings modal or a WebRTC Call Room toolbar).

### 4.1 Contextual Invite Composer (`<fzl-invite-composer>`)

Lock `purpose`, `resource-id`, and `resource-name` so the user shares a specific item immediately:

```js
import { LitElement, html } from 'lit'
import '@fzl/webcomponents-lit/invite-composer'
import { authService, inviteService } from 'fzl-fund-appshell--lit'

class WorkspaceShareDialog extends LitElement {
  render() {
    const provider = {
      create: (input) => inviteService.create(input),
    }

    return html`
      <fzl-invite-composer
        purpose="workspace-member"
        lock-purpose
        resource-id="ws-42"
        resource-name="Alpha Strategy Fund"
        .purposes=${inviteService.getPurposes()}
        .provider=${provider}
        .currentUser=${authService.getCurrentUser()}
        @fzl-invite-created=${(e) => console.log('Share URL:', e.detail.url)}
      ></fzl-invite-composer>
    `
  }
}
```

### 4.2 Guest-Accessible Open Links (`mode="link"`, `requireAuthToAccept: false`)

For purposes such as `webrtc-call` or public collaborative rooms where guests can join without registering:
- Configure `requireAuthToAccept: false` and `allowMultiUse: true` on the purpose.
- In `<fzl-invite-composer>`, set `mode="link"` (or keep `allow-mode-switch` so hosts can toggle between nominal invite and shareable link).
- When a guest opens `#/convite/:token`, `<fzl-invite-accept>` shows a **Accept & Open / Enter as guest** flow alongside optional Sign In links, then navigates to `resolveRedirect(invitation)`.

### 4.3 Headless Usage (`FzlInviteController`) & Standalone QR SVG

Build custom invite UIs or render QR codes directly in any Lit or vanilla JS component:

```ts
import { FzlInviteController } from '@fzl/webcomponents-lit/controllers'
import { generateQrMatrix, renderQrSvg } from '@fzl/webcomponents-lit/invite'

// Headless controller inside LitElement:
const invites = new FzlInviteController(this, {
  provider: myProvider,
  purposes: { task: { label: 'Task Collaboration' } },
})

// Offline, CSP-safe SVG markup for any URL up to 455 UTF-8 bytes (QR Versions 1–14 EC-L):
const matrix = generateQrMatrix('https://app.example.com/#/convite/abc123')
const svgMarkup = renderQrSvg('https://app.example.com/#/convite/abc123', { size: 180 })
```

See [FzlInviteController Docs](../controllers/invite.md), [`<fzl-invite-composer>`](../components/invite-composer.md), [`<fzl-invite-accept>`](../components/invite-accept.md), and [`<fzl-invite-manager>`](../components/invite-manager.md) for full CEM-synced API tables.

---

## 5. Routes, Auth Handoff & Email-Mismatch Policies

### 5.1 Built-in Routes & Navigation Helpers

When `invites.enabled` is `true`:
- `#/convite/:token` (and `#/invite/:token`) renders `<invite-accept-view>` with `<fzl-invite-accept>`.
- `#/convites` (and `#/invites`) renders `<invites-view>` with `<fzl-invite-composer>` + `<fzl-invite-manager>`.
- Navigation helpers exported from `fzl-fund-appshell--lit`: `navigateToInvites()` and `navigateToInvite(token)`.

### 5.2 Authentication Return Handoff

1. An unauthenticated user opens `#/convite/<token>` where `requireAuthToAccept` is `true`.
2. Clicking **Sign in** or **Create account** triggers `<invite-accept-view>` to call `inviteService.savePendingInvite({ token, email })` (stored in `sessionStorage` with a 2-hour TTL) and navigate to `#/conta/entrar` or `#/conta/cadastro`.
3. `<auth-view>` detects the pending invite, shows `auth.invitePendingNotice`, and prefills the invitee's `email` input if provided.
4. Upon successful sign-in, sign-up, or social/external OAuth return (`app-shell.js` subscription on `authService`), the shell automatically navigates back to `#/convite/<token>`, keeping the flow seamless.

### 5.3 Nominal Email-Mismatch Policy (`strictEmailMatch`)

For `mode === 'personal'` invites that include `invitee.email`, `checkInvitationEmailMatch(invitation, user.email)` compares emails case-insensitively:
- `'ignore'`: Allows accepting with any signed-in email without warnings.
- `'warn'` *(default)*: Displays a warning banner with a **Switch account** (`fzl-invite-switch-account`) shortcut while still allowing acceptance.
- `'block'`: Disables the Accept button in `<fzl-invite-accept>` and throws an error in `localInviteProvider.accept()` unless the signed-in email matches `invitee.email`.

---

## 6. Shell Events, Notifications, Analytics & Custom Purpose i18n

### 6.1 `SHELL_EVENTS` Payload Reference

Subscribe globally via `createAppShell({ on: { ... } })` or `shellEvents.on(eventName, fn)`:

| Event Name | Payload | Trigger |
| :--- | :--- | :--- |
| `invite:created` | `{ invitation, url }` | Invite created successfully |
| `invite:received` | `{ invitation }` | Personal invite created targeting a user |
| `invite:accepted` | `{ invitation, user, redirectTo }` | Invite accepted |
| `invite:declined` | `{ invitation, user, reason }` | Invite declined |
| `invite:revoked` | `{ invitation, user }` | Sent invite revoked by sender |
| `invite:error` | `{ action, error }` | Failure during `create`, `resolve`, `accept`, `decline`, `revoke`, or `resend` |

### 6.2 Notifications & Analytics

- **Notifications:** When `notifyOnReceive !== false`, creating a personal invite targeting a known local user ID or email adds an actionable bell notification with `href: '#/convite/<token>'`; accepting notifies the inviter with `href: '#/convites'`.
- **Analytics:** `inviteService` tracks `invite_created`, `invite_accepted`, `invite_declined`, and `invite_revoked` via `analyticsService.track()` (respecting CMP/LGPD consent settings).

### 6.3 Localizing Custom Purposes & Roles

Define `labelKey` / `descriptionKey` on your purposes and roles, and supply matching dictionaries via `createAppShell({ i18n: { catalogs } })`:

```js
createAppShell({
  i18n: {
    catalogs: {
      'pt-BR': { myApp: { inviteTask: 'Colaboração em Tarefa', roleAssignee: 'Responsável' } },
      'en-US': { myApp: { inviteTask: 'Task Collaboration', roleAssignee: 'Assignee' } },
      'es-ES': { myApp: { inviteTask: 'Colaboración en Tarea', roleAssignee: 'Responsable' } },
    },
  },
  invites: {
    enabled: true,
    purposes: {
      'task-collab': {
        labelKey: 'myApp.inviteTask',
        roles: [{ value: 'assignee', labelKey: 'myApp.roleAssignee' }],
      },
    },
  },
})
```

`inviteService.getPurposes()` automatically resolves localized `label`, `description`, and `roles[].label` whenever the active locale changes.

---

## 7. Security & Local Testing Checklist

### Production Backend Checklist
- Generate or verify cryptographic, unguessable tokens on the server; treat client-generated tokens only as fallback/dev IDs unless validated.
- Enforce `expiresAt`, `status` (`pending` only), `maxUses` atomic counters (prevent concurrent race conditions), and `revoked` checks on the server before granting resource access.
- Verify authenticated session identity and `strictEmailMatch` / RBAC permissions server-side before returning private resource metadata or recording acceptance.
- Rate-limit `GET /token/:token` and `POST /create` endpoints to prevent brute-force probing or invite spam.

### Quick End-to-End Local Demo Test
1. Run `npm run dev` in `appshell-lit/` and open the demo AppShell (`appshell-lit/demo/` enables `workspace-member`, `document-review`, and `webrtc-call`).
2. Sign up as User A (`alice@example.com`), open the drawer **Account ➔ Invites** (`#/convites`), and create a personal invite targeting `bob@example.com` (or use `webrtc-call` in `link` mode).
3. Copy the `#/convite/...` URL (or scan the SVG QR code).
4. Sign out, open the copied URL in a private window or same browser: observe `<fzl-invite-accept>` showing the preview and prompting authentication.
5. Click **Sign in / Create account**, register or log in as `bob@example.com` (notice the pending banner & prefilled email), and verify automatic return to `#/convite/...`, acceptance, redirect, and updated **Sent / Received** lists under `#/convites`.
