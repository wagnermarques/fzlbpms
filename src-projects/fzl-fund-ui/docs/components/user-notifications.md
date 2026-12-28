# User Notifications (`<user-notifications>`)

> **Status:** Ready  
> **Category:** System & AppShell (`system`)  
> **Implementations:**
> - Lit: `<user-notifications>` (`fzl-fund-appshell--lit`)

---

## 1. Overview & Purpose

`<user-notifications>` is the AppShell notification bell widget. It subscribes to `notificationService`, renders a live unread badge counter (`99+` cap), opens a top-layer `md-menu` (`positioning="popover"`), marks individual items read (and navigates if `item.href` is present), and provides a one-click **Mark all as read** action.

Normally rendered inside `<user-status>` when the user is signed in, `<user-notifications>` can also be placed directly in custom AppShell toolbars or headers.

---

## 2. Usage Examples

```html
<header>
  <user-notifications></user-notifications>
</header>
```

```js
import { notificationService } from 'fzl-fund-appshell--lit';

notificationService.push({
  title: 'Novo documento compartilhado',
  body: 'Relatório trimestral disponível para revisão.',
  href: '#/componentes/document-reader',
});
```

---

## 3. API Reference

`<user-notifications>` has no required attributes; state is driven reactively via `notificationService.subscribe(...)` and translated via `I18nController`.
