# `fzl-fund-appshell--lit`

> Shell de aplicação PWA desenvolvido em Lit 3.x, parte integrante do ecossistema de fundos `fzlbpms-funds` no monorepo `fzl-fund-ui`.

O **AppShell** atua como a casca anfitriã e integradora para os Web Components do monorepo (`@fzl/webcomponents-lit`, `@fzl/design-tokens`, etc.). Ele provê roteamento client-side via hash (`#/`), gerenciamento de estado reativo, autenticação social (Google OAuth2 e Microsoft Entra ID), notificações Web Push, **Screen Wake Lock API ativo por padrão (`navigator.wakeLock`)**, internacionalização (i18n), leitor de acessibilidade (TTS) e PWA offline.

### 💡 Tela Ativa (Screen Wake Lock API)

O AppShell mantém a tela do celular ativa enquanto o PWA estiver visível em primeiro plano via **Screen Wake Lock API** (`navigator.wakeLock`), configurada como **ativa por padrão** em `appshell.config.js` (`wakeLock: { enabled: true, defaultActive: true }`):
* **Liberação e reativação automática:** o sistema operacional libera o bloqueio quando o usuário minimiza o PWA, troca de aba/app ou bloqueia a tela; o shell solicita novamente via `visibilitychange` ao retornar para primeiro plano.
* **Controle pelo usuário:** acessível no menu em **Config ➔ Tela ativa** (`#/config/tela`) para ligar/desligar ou liberar na sessão atual.
* **Uso programático em tarefas específicas:** `wakeLockService.request()` e `await wakeLockService.release()`.

### 📹 WebRTC Opt-In (Áudio, Vídeo, Tela & Canal P2P)

As funcionalidades WebRTC vêm **desligadas por padrão (`enabled: false`)** no esquema do AppShell para manter enxuto o bundle de aplicações que não utilizam comunicação em tempo real. Quando uma aplicação habilita `webrtc: { enabled: true, ... }` em `appshell.config.js` (como nesta demo):
* **Rota & Menu Config:** exibe **Config ➔ WebRTC & Chamadas** (`#/config/webrtc`) com diagnóstico STUN/ICE, teste de câmera/microfone e preferências locais, carregando `<fzl-webrtc-device-check>` sob demanda.
* **Sinergias automáticas:** integra com `wakeLockService` (mantém a tela acesa durante chamadas) e `networkService` (dispara `restartIce()` em troca de rede).
* **Componentes Web & Controller:** `<fzl-webrtc-call>`, `<fzl-webrtc-device-check>`, `<fzl-webrtc-data-channel>` e `FzlWebRtcController` com sinalização plugável (`broadcast`, `manual` serverless por token/link, `websocket` e `custom`). Consulte o [ADR 010](../docs/architecture/010-webrtc-opt-in-architecture.md).

---

## 🚀 Comandos Principais (a partir da raiz do monorepo)

| Comando | Descrição |
| :--- | :--- |
| `npm run dev:appshell` | Inicia o servidor Vite de desenvolvimento do AppShell |
| `npm run build:appshell` | Compila o `@fzl/webcomponents-lit` e gera o bundle de produção em `appshell-lit/dist/` |
| `npm test --workspace=fzl-fund-appshell--lit` | Executa a suíte completa de testes unitários (Vitest) |

---

## 🌿 Estratégia de Branches & Gestão de Releases

Para garantir alta disponibilidade e evitar que alterações em desenvolvimento desestabilizem a aplicação no ar, adotamos a convenção de branches:

```mermaid
gitGraph
   commit id: "v1.0.0"
   branch release
   checkout release
   commit id: "Deploy Release v1.0.0" tag: "v1.0.0"
   checkout main
   commit id: "feat: novo widget"
   commit id: "fix: ajuste no shell"
   checkout release
   merge main id: "Merge main -> release"
   commit id: "Deploy Release v1.1.0" tag: "v1.1.0"
```

* **`main`**: Branch de desenvolvimento contínuo. Commits e PRs são integrados aqui. A cada push, o GitHub Actions executa os testes e publica uma versão de preview no ar.
* **`release`**: Branch estável que representa rigorosamente o estado homologado em produção.

### Como Lançar uma Nova Release (Automação SemVer)

O pacote `fzl-fund-appshell--lit` inclui o CLI `appshell-release` (`appshell-lit/scripts/release.mjs`), que calcula automaticamente a próxima versão semântica (`patch`, `minor` ou `major`) a partir de `package.json` e das tags `v*` existentes, atualiza `package.json` / `package-lock.json` / `CHANGELOG.md`, cria o commit `chore(release): vX.Y.Z`, avança a branch `release` e cria a tag anotada `vX.Y.Z`:

```bash
# Pré-visualizar próximo incremento (patch | minor | major)
npx appshell-release minor --dry-run

# Criar próxima minor release, atualizar branch release + tag e enviar ao GitHub
npx appshell-release minor --push

# Criar próxima major release (ex.: v1.0.0)
npx appshell-release major --push
```

No próprio monorepo `fzl-fund-ui`, também é possível usar `npm run release -- minor --sync-workspaces --version-branch --push` ou acionar o workflow [`release-appshell.yml`](../.github/workflows/release-appshell.yml) no GitHub Actions.

#### Uso do Pipeline Reutilizável em Outras Aplicações

Qualquer repositório consumidor do AppShell pode reutilizar exatamente o mesmo fluxo de SemVer + criação de branch (`release` e `release-X.Y.Z`) + **GitHub Release** adicionando `.github/workflows/release.yml`:

```yaml
name: Release

on:
  workflow_dispatch:
    inputs:
      bump:
        description: 'Incremento semântico da versão'
        required: true
        default: 'minor'
        type: choice
        options:
          - minor
          - major
          - patch
      dry_run:
        description: 'Simular sem publicar'
        required: true
        default: false
        type: boolean

permissions:
  contents: write

jobs:
  release:
    uses: wagnermarques/fzl-fund-ui/.github/workflows/reusable-release.yml@main
    with:
      bump: ${{ inputs.bump }}
      dry_run: ${{ inputs.dry_run }}
```

---

## 🛡️ Plano de Contingência: Redeploy de Emergência (Rollback em 1 Clique)

Se um deploy recente disparado pela branch `main` introduzir algum erro de runtime ou quebrar a aplicação no ar, você **não precisa** correr para criar commits de `git revert` sob pressão.

A pipeline [`.github/workflows/deploy-appshell.yml`](../.github/workflows/deploy-appshell.yml) possui um seletor parametrizado de rollback que recompila e restaura a versão estável da `release` em menos de 1 minuto:

### Como Acionar o Rollback

#### Opção A — Pela Interface Web do GitHub (Recomendado)
1. Acesse o repositório no GitHub e vá até a aba **Actions**.
2. No menu lateral esquerdo, selecione o workflow **Deploy appshell (GitHub Pages)**.
3. No canto superior direito, clique em **Run workflow**.
4. No campo **Branch ou tag para deploy/rollback no GitHub Pages**, selecione: **`release`**.
5. Clique no botão verde **Run workflow**.

#### Opção B — Pelo Terminal com GitHub CLI (`gh`)
```bash
gh workflow run deploy-appshell.yml -f target_ref=release
```

---

## ♿ Centro de Testes de Acessibilidade (ARC Toolkit & WCAG 2.2)

O AppShell inclui uma área dedicada no menu lateral de navegação com **6 views interativas de homologação de acessibilidade**, especialmente desenhadas para inspeção com a extensão **ARC Toolkit (TPGi)** no Chrome DevTools:

* **Visão Geral & Hub ARC (`#/testes-acessibilidade`)**: Mapeamento de 25+ helpers do ARC Toolkit, critérios WCAG 2.2 e LBI.
* **Estrutura & Semântica (`#/testes-acessibilidade/estrutura`)**: Headings (H1-H4), Landmarks HTML5/ARIA, Lists, Tables e Languages (pt-BR / en / es).
* **Formulários & Mídia (`#/testes-acessibilidade/formularios-midia`)**: Rótulos `label for`, fieldset/legend, aria-invalid, imagens descritivas/decorativas e mídia rica com transcrição.
* **Teclado & Navegabilidade (`#/testes-acessibilidade/teclado-foco`)**: Buttons, Links, Skip Link, Tab Order e boas práticas de tabindex (0 vs -1).
* **ARIA & Regiões Vivas (`#/testes-acessibilidade/aria-live`)**: Regiões ativas `aria-live` (polite/assertive), Tabs WAI-ARIA, Accordion e integridade de IDs únicos.
* **Espaçamento, Reflow & Contraste (`#/testes-acessibilidade/reflow-spacing`)**: Check Text Spacing (WCAG 1.4.12), Check Page Reflow a 320px sem scroll horizontal (WCAG 1.4.10) e contraste de cores AAA.

---

### 🌐 Internacionalização (i18n) Reativa de Ponta a Ponta

Todo o AppShell (`app-shell`, drawer, breadcrumbs, título do documento, relógio, notificações, autenticação, perfil e todas as telas em **Config**) e seus Web Components reagem imediatamente à troca de idioma em **Config ➔ Idioma** (`#/config/idioma`) ou pelo seletor rápido `PT | EN | ES` no cabeçalho (`pt-BR`, `en-US`, `es-ES`):
* **Camada AppShell (`I18nController` + `i18nService`):** subscrição reativa em Lit (`new I18nController(this)`), suporte a `Intl.PluralRules` / `Intl.DateTimeFormat` / `Intl.NumberFormat`, e extensão via `createAppShell({ i18n: { catalogs } })` com `labelKey` em seções e rotas.
* **Camada Web Components (`FzlLocaleController` + `@fzl/core`):** elementos independentes como `<fzl-lit-crumb>` observam atributos `[lang]`/`[dir]` (inclusive atravessando Shadow DOM) e o evento `fzl:locale-change`.
* **Linter de paridade:** execute `npm run i18n:check` na raiz do monorepo para validar 100% de paridade de chaves e marcadores `{variavel}` entre `pt-BR`, `en-US` e `es-ES`.

---

## 📚 Documentação Complementar

* [ADR 004: Arquitetura de Internacionalização (i18n) e Localização (l10n)](../docs/architecture/004-internationalization-and-localization.md)

* [ADR 009: Testabilidade de Acessibilidade com ARC Toolkit, WCAG 2.2 e LBI](../docs/architecture/009-accessibility-testability-and-arc-toolkit.md)
* [ADR 008: Arquitetura de Acessibilidade (WCAG 2.2 / LBI) e Leitor TTS](../docs/architecture/008-accessibility-architecture-and-widgets.md)
* [Guia Completo de Deploy, CI/CD e Ambientes](./documentation/deploy.md)
* [Especificação Arquitetural do AppShell](./documentation/specification.md)
* [ADR 003: Integração do AppShell no Monorepo](../docs/architecture/003-appshell-in-monorepo.md)
* [Guia de Integração de Web Components em Aplicações Hospedeiras](../docs/guides/host-integration.md)
