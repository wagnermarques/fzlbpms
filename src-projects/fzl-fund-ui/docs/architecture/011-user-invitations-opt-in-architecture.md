# ADR-011: Opt-In Multi-Purpose User Invitations Architecture

- **Status:** Accepted
- **Date:** 2026-12-04
- **Affected Packages:** `@fzl/webcomponents-lit`, `fzl-fund-appshell--lit`

---

## Context and Motivation

Multiple domain applications built on top of `fzl-fund-appshell--lit` and `@fzl/webcomponents-lit` need a consistent way for one user to invite another user into different application contexts — such as workspace/organization membership, document review workflows, synchronous WebRTC call rooms, collaborative events, or scheduled tasks.

Re-implementing invite creation forms, share channels, token resolution, expiration handling, authentication return handoff, and inbox/outbox management in every consumer app causes duplication, inconsistent UX, and subtle bugs around auth redirects or security boundaries. Conversely, forcing invitation views and UI widgets into every application bundle would inflate apps that have no collaborative features.

We therefore standardize a **strictly opt-in, multi-purpose User Invitations infrastructure** split across reusable Lit Web Components, a headless reactive controller, and an AppShell orchestration service.

---

## Architectural Decisions

### 1. Strict Opt-In in AppShell (`invites.enabled = false` by default)

In [`appshell-lit/src/app-config.js`](../../appshell-lit/src/app-config.js) and [`appshell-lit/src/create-app-shell.js`](../../appshell-lit/src/create-app-shell.js), `validateInvites()` defaults `invites.enabled` to `false`.

When disabled:
- The shell routes `#/convite/:token` (`#/invite/:token`) and `#/convites` (`#/invites`) fall through to `<not-found-view>`.
- The **Invites** (`mail`) item is omitted from the Account section of the navigation drawer.
- `invite-accept-view.js`, `invites-view.js`, and `@fzl/webcomponents-lit/invite-*` modules are never imported — they are only loaded via dynamic `import()` inside [`app-shell.js`](../../appshell-lit/src/webcomponents/app-shell.js) when `inviteService.isConfigured()` is `true`.

Configuration is intentionally split between **declarative build-time values** (`appshell.config.js`, inspected in Node during Vite build) and **runtime hooks/adapters** passed to `createAppShell()` in the browser:

- **Build-time `INVITES_CONFIG_KEYS`:** `enabled`, `backend`, `basePath`, `routePrefix`, `defaultTtlHours`, `allowMultiUseLinks`, `channels`, `showInDrawer`, `notifyOnReceive`, `strictEmailMatch`, `purposes` (excluding function callbacks).
- **Runtime-only `INVITES_RUNTIME_KEYS`:** `provider`, `onAccept`, `onDecline`, `onCreate`, plus per-purpose `resolveRedirect(invitation)`.
- **Environment override:** `invites.basePath` is registered in `OVERRIDABLE_PATHS` (`VITE_APPSHELL_INVITES_BASE_PATH`).
- **Secret protection:** `rejectSecrets()` rejects any config key matching `/secret|passw|private|credential/i`.

### 2. Multi-Purpose Registry (`purposes`) and Dual Delivery Modes (`personal` | `link`)

Instead of hardcoding a single "invite user" concept, consuming apps declare a domain map under `invites.purposes` (normalized to `FzlInvitePurpose[]` by `normalizeInvitePurposes()` and `inviteService.getPurposes()`). Each purpose can specify:
- Metadata: `label` / `labelKey`, `description` / `descriptionKey`, `icon`
- Authorization & roles: `roles` (`{ value, label | labelKey, description? }[]`), `defaultRole`
- Acceptance policy: `requireAuthToAccept`, `strictEmailMatch` (`'ignore' | 'warn' | 'block'`)
- Link behavior: `allowMultiUse`, `defaultTtlHours`, `channels`
- Post-accept navigation: `defaultRedirect`, `resolveRedirect(invitation)`

Two delivery modes (`FzlInviteMode`) are supported first-class:

1. **`personal` (Nominal Single-Use Invites):** Targeted at an explicit recipient (`invitee.email`, `invitee.phone`, `invitee.name`, `invitee.userId`), with optional inline `<fzl-contact-picker>` selection (listening to `fzl-contact-select`) and configurable email-mismatch policy (`ignore` | `warn` | `block`).
2. **`link` (Shareable Open Links):** Generates a shareable invite URL supporting single-use (`maxUses: 1`) or multi-use (`maxUses: 0` unlimited or `maxUses: N` capped), and optional guest acceptance (`requireAuthToAccept: false`).
   - **Multi-use storage invariant:** In `localInviteProvider` ([`invite-service.js`](../../appshell-lit/src/services/invite-service.js)), multi-use links keep `status: 'pending'` in persistent storage while incrementing `usesCount` until `maxUses > 0 && usesCount >= maxUses`. Meanwhile, `accept()` returns `{ invitation: { ...stored, status: 'accepted' }, redirectTo }` so the accepting user immediately receives confirmation UI while subsequent recipients can continue opening the link.

### 3. Headless Controller, Subpath Web Components & Offline QR Generation

All presentation and state primitives live in `@fzl/webcomponents-lit` with tree-shakeable subpath exports:

- **`@fzl/webcomponents-lit/controllers` (`FzlInviteController`):** Extends `FzlBaseController` in [`invite.controller.ts`](../../webcomponents-lit/src/controllers/invite.controller.ts), encapsulating purpose normalization, creation, token resolution, accept/decline/revoke/resend, list refresh, channel share helpers, and reactive `fzl-invite-*` host events.
- **`@fzl/webcomponents-lit/invite` (Pure Types, Helpers & Offline QR):** Exports types, `generateInviteToken`, `buildInviteUrl`, `isInvitationExpired`, `getEffectiveInvitationStatus`, `checkInvitationEmailMatch`, `buildInviteShareUrls`, and a zero-dependency ISO/IEC 18004 Byte-Mode QR Code generator (`generateQrMatrix`, `renderQrSvg`, Versions 1–14, Error Correction Level L) in [`qr-svg.ts`](../../webcomponents-lit/src/components/invite/qr-svg.ts).
- **`@fzl/webcomponents-lit/invite-composer` (`<fzl-invite-composer>`):** Multi-purpose composer UI with personal/link toggle, role picker, expiration selector, `<fzl-contact-picker>`, copy button, Web Share API (`native`), WhatsApp/Telegram/Email links, and inline SVG `<path>` QR preview.
- **`@fzl/webcomponents-lit/invite-accept` (`<fzl-invite-accept>`):** Invitation landing card handling `pending`, `accepted`, `declined`, `revoked`, `expired`, `loading`, and error states, guest acceptance, sign-in/sign-up handoff (`fzl-invite-auth-request`), and email-mismatch warnings/blocks (`fzl-invite-switch-account`).
- **`@fzl/webcomponents-lit/invite-manager` (`<fzl-invite-manager>`):** Tabbed **Received / Sent** dashboard with pending count badges, status/purpose filters, and Accept/Decline/Open/Copy/Resend/Revoke actions.

### 4. Pluggable Provider Contract

Following the same architecture as `authService` (`localProvider` vs. custom/REST backends), [`inviteService`](../../appshell-lit/src/services/invite-service.js) delegates persistence and lifecycle mutations to an `FzlInviteProvider`:

1. **`localInviteProvider` (`createLocalInviteProvider`):** Default zero-backend provider backed by `localStorage` (`invites:records`) with cross-tab `storage` event synchronization. Ideal for local development, demos, and prototypes.
2. **`createRestInviteProvider`:** REST adapter built on `backendService`, automatically wired when `invites.backend` (and optional `invites.basePath`) is configured.
3. **Custom Provider:** Any object passed to `invites.provider` implementing `{ create, resolveToken, accept, decline, revoke }` and optionally `{ resend, listSent, listReceived, subscribe }`.

### 5. AppShell Synergies & Auth-Return Flow

```mermaid
sequenceDiagram
    actor Inviter
    participant Composer as "<fzl-invite-composer> / inviteService"
    participant Store as "Provider (Local / REST / Custom)"
    participant Notify as "notificationService & SHELL_EVENTS"
    actor Invitee
    participant Auth as "<auth-view> / sessionStorage"
    participant Accept as "<fzl-invite-accept> (#/convite/:token)"

    Inviter->>Composer: Create invite (purpose, mode, role, resource)
    Composer->>Store: provider.create(normalized)
    Store-->>Composer: FzlInvitation { token, ... }
    Composer->>Notify: Add clickable href notification + emit invite:created
    Inviter->>Invitee: Share link / WhatsApp / Telegram / Email / QR SVG

    Invitee->>Accept: Open #/convite/:token
    Accept->>Store: provider.resolveToken(token)
    alt Auth required & not signed in
        Accept->>Auth: savePendingInvite({ token, email }) (2h TTL) -> navigate to #/conta/entrar
        Auth->>Auth: Show invitePendingNotice + prefill email
        Invitee->>Auth: Sign in / Sign up (local or social/external)
        Auth->>Accept: Redirect back to #/convite/:token
    end
    Invitee->>Accept: Click Accept
    Accept->>Store: provider.accept({ token, user })
    Store-->>Accept: { invitation, redirectTo? }
    Accept->>Notify: Notify inviter + emit invite:accepted + track analytics
    Accept->>Invitee: Navigate to resolveRedirect(invitation)
```

Key platform integrations:
- **Actionable notifications:** [`notification-service.js`](../../appshell-lit/src/services/notification-service.js) and [`user-notifications.js`](../../appshell-lit/src/webcomponents/user-notifications.js) support optional `href` links so clicking an invite notification marks it read and navigates directly to `#/convite/:token` (or `#/convites` when accepted).
- **Shell event bus & analytics:** `bridgeInvites(shellEvents, inviteService)` emits `invite:created`, `invite:received`, `invite:accepted`, `invite:declined`, `invite:revoked`, and `invite:error` on `shellEvents`; `inviteService` tracks `invite_created`, `invite_accepted`, `invite_declined`, and `invite_revoked` via `analyticsService`.
- **Full i18n parity:** All built-in UI strings and shell messages exist in `pt-BR`, `en-US`, and `es-ES` (`npm run i18n:check`).

### 6. Security & Privacy Model

- **Offline CSP-safe QR rendering:** Generating QR matrices locally via `qr-svg.ts` avoids sending sensitive invite tokens to external QR image APIs and satisfies strict Content Security Policies (`img-src 'self'`).
- **Token generation:** Default tokens are 128-bit URL-safe random strings via `crypto.getRandomValues`.
- **Server-side authority requirement:** Client checks (`strictEmailMatch`, `requireAuthToAccept`, client-side expiry checks, and `<fzl-invite-accept>` button states) improve UX and catch mistakes early, **never** replacing authorization checks. Production deployments using `createRestInviteProvider` or a custom provider **must** validate token entropy/signature, expiration, revocation, `maxUses`, authentication, email ownership, and authorization on the backend.
