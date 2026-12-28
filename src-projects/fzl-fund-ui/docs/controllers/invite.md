# `FzlInviteController` — Controller Reativo de Convites Multi-Finalidade

Controller headless da biblioteca `@fzl/webcomponents-lit/controllers` construído sobre `FzlBaseController` para encapsular criação, resolução por token, aceitação/recusa/revogação, listagem e compartilhamento de convites em UIs customizadas.

---

## Importação

```ts
import { FzlInviteController } from '@fzl/webcomponents-lit/controllers'
import {
  buildInviteUrl,
  getEffectiveInvitationStatus,
  checkInvitationEmailMatch,
  generateQrMatrix,
  renderQrSvg,
} from '@fzl/webcomponents-lit/invite'
```

---

## Principais Capacidades

- **Registro de Finalidades (`purposes`):** aceita múltiplos propósitos declarativos (`id`, `roles`, `defaultRole`, `requireAuthToAccept`, `strictEmailMatch`, `allowMultiUse`, `defaultTtlHours`, `channels`, `resolveRedirect`).
- **Ciclo Completo de Convites:** `createInvite()`, `resolveToken()`, `acceptInvite()`, `declineInvite()`, `revokeInvite()`, `resendInvite()`, `refreshLists()`.
- **Compartilhamento Multi-Canal:** `shareInvite(invitation, channel)` para `copy`, `whatsapp`, `telegram`, `email`, `qr` e `native` (Web Share API).
- **Eventos de Host Reativos:** emite `fzl-invite-created`, `fzl-invite-accepted`, `fzl-invite-declined`, `fzl-invite-revoked`, `fzl-invite-resent`, `fzl-invite-share` e `fzl-invite-error`.

---

## Exemplo em Componente Lit

```ts
import { LitElement, html } from 'lit'
import { customElement } from 'lit/decorators.js'
import { FzlInviteController } from '@fzl/webcomponents-lit/controllers'

@customElement('meu-painel-convites')
export class MeuPainelConvites extends LitElement {
  private invites = new FzlInviteController(this, {
    purposes: {
      equipe: { label: 'Membro da equipe', defaultRole: 'editor' },
    },
  })

  async createTeamInvite(email: string) {
    return this.invites.createInvite({
      purpose: 'equipe',
      mode: 'personal',
      invitee: { email },
    })
  }

  render() {
    return html`<p>Convites enviados: ${this.invites.sent.length}</p>`
  }
}
```

---

## Documentação Relacionada

- [ADR-011: Opt-In Multi-Purpose User Invitations Architecture](../architecture/011-user-invitations-opt-in-architecture.md)
- [User Invitations — AppShell & Web Components Integration Guide](../guides/user-invitations.md)
- [`<fzl-invite-composer>`](../components/invite-composer.md)
- [`<fzl-invite-accept>`](../components/invite-accept.md)
- [`<fzl-invite-manager>`](../components/invite-manager.md)
