# FZL Web Components — Documentation Hub

Welcome to the documentation hub for `fzl-fund-ui-widgets-components`. This directory is structured using a **Docs-as-Code** workflow so that our documentation stays strictly synchronized with the implementation across all three Web Component approaches (`webcomponents-es6`, `webcomponents-lit`, and `webcomponents-angular`).

---

## How We Keep Documentation Synchronized

Every widget follows a 4-step lifecycle:

```mermaid
flowchart LR
    Step1["1. Component Spec\n(docs/components/<widget>.md)"] --> Step2["2. TypeScript + JSDoc\n(@customElement, @attr, @fires)"]
    Step2 --> Step3["3. CEM Analyzer\n(custom-elements.json)"]
    Step3 --> Step4["4. Auto-Sync Docs & Storybook\n(npm run docs:sync)"]
```

1. **Specification First (`docs/components/<name>.md`):** Before coding a new widget, copy [`_template.md`](./components/_template.md) to define the UX purpose, functional requirements, and target attributes/events across ES6, Lit, and Angular.
2. **Code with Rich JSDoc Annotations:** Document attributes, properties, custom events, slots, CSS variables, and Shadow DOM parts directly in the TypeScript component class.
3. **Custom Elements Manifest (`npm run analyze`):** Generates standards-compliant `custom-elements.json` files inside each package.
4. **Automated Markdown Sync (`npm run docs:sync`):** Injects the generated API tables between `<!-- CEM:START -->` and `<!-- CEM:END -->` markers in `docs/components/<name>.md`.

---

## Contents

### Architecture Decision Records (`docs/architecture/`)
- [ADR-001: Monorepo Workspace & Multi-Engine Web Components](./architecture/001-monorepo-and-tech-stack.md)
- [ADR-002: Design Tokens, Shadow DOM Encapsulation & Form Participation](./architecture/002-design-tokens-and-shadow-dom.md)
- [ADR-003: Appshell Lit dentro do monorepo](./architecture/003-appshell-in-monorepo.md)
- [ADR-004: Internationalization (i18n) & Localization (l10n) Architecture](./architecture/004-internationalization-and-localization.md)
- [ADR-005: Shared Widget Core, Utilities, and Mixins (`@fzl/core`)](./architecture/005-widget-core-and-mixins.md)
- [ADR-006: Reactive Store & State Management Architecture](./architecture/006-reactive-store-and-data-model.md)
- [ADR-007: Plataformas de Gestão de Consentimento (CMPs), Cookiebot e Alternativas Livres](./architecture/007-consent-management-platforms-and-cookiebot.md)
- [ADR-008: Arquitetura de Acessibilidade (WCAG 2.2 / LBI), Leitor de Texto em Voz Alta (TTS) e Catálogo de Widgets](./architecture/008-accessibility-architecture-and-widgets.md)
- [ADR-009: Testabilidade de Acessibilidade (Accessibility Testability), ARC Toolkit e Normas Regulatórias (WCAG 2.2, WAI-ARIA 1.2, LBI)](./architecture/009-accessibility-testability-and-arc-toolkit.md)
- [ADR-010: Arquitetura Opt-In de WebRTC (Áudio, Vídeo, Tela e P2P `RTCDataChannel`)](./architecture/010-webrtc-opt-in-architecture.md)
- [ADR-011: Opt-In Multi-Purpose User Invitations Architecture](./architecture/011-user-invitations-opt-in-architecture.md)
- [ADR-012: Security, Privacy & Regulatory Compliance Infrastructure](./architecture/012-security-privacy-compliance-architecture.md)

### Feature Roadmaps & Planning (`docs/roadmap/`)
- [Internationalization (i18n) & Localization (l10n) Roadmap](./roadmap/i18n-roadmap.md)

### Integration Guides (`docs/guides/`)
- [Consuming `<fzl-*>` Widgets in Host Applications (Angular, React, Vue, Plain HTML)](./guides/host-integration.md)
- [Migrar Dados do Usuário e CRUD Local-First](./guides/migrar-para-user-data-e-crud.md)
- [User Invitations — Opt-In AppShell & Web Components Guide](./guides/user-invitations.md)
- [Security, Privacy & Regulatory Compliance — Appshell Hub & Consumer Tests Guide](./guides/security-and-compliance.md)
- [AppShell Deployment, Release Strategy & Rollback Guide](../appshell-lit/documentation/deploy.md)

### Reactive Controllers (`docs/controllers/` & Overview)
- [Extensible Reactive Controllers Overview (`@fzl/webcomponents-lit/controllers`)](./components/controllers.md)
- [`FzlBaseController` — Base Lifecycle & Headless Subscriptions](./controllers/base.md)
- [`FzlLocaleController` — Reactive i18n & RTL Direction Controller](./controllers/locale.md)
- [`FzlUserDataController` — Per-User IndexedDB / Storage Isolation](./controllers/user-data.md)
- [`FzlCrudBaseController` — Local-First Multi-Source CRUD & Sync](./controllers/crud-base.md)
- [`FzlDataGridController` — Store-Bound Grid State, Sorting, Filtering & CSV](./controllers/data-grid.md)
- [`FzlCalendarController` — Google Calendar–Style Tasks & Events Controller](./controllers/calendar.md)
- [`FzlBookmarksController` — Reactive Bookmarks & Notes Controller](./controllers/bookmarks.md)
- [`FzlSocialAuthController` — Google GIS & Microsoft Entra Auth Controller](./controllers/social-auth.md)
- [`FzlCloudUploadController` — Multi-Provider Cloud Upload Controller](./controllers/cloud-upload.md)
- [`FzlPersonalCloudDocsController` — Personal Google Drive / OneDrive Sync](./controllers/personal-cloud-docs.md)
- [`FzlDocxReaderController` — Native OOXML `.docx` Reader Controller](./controllers/docx-reader.md)
- [`FzlWebRtcController` — Controller Reativo WebRTC & Sinalização Plugável](./controllers/webrtc.md)
- [`FzlInviteController` — Reactive Multi-Purpose Invitations Controller](./controllers/invite.md)

### Component Specifications (`docs/components/`)
- [Component Specification Template (`_template.md`)](./components/_template.md)

#### Forms & Controls
- [`<fzl-button>` — Push Button Control (Lit, ES6, Angular)](./components/button.md)
- [`<fzl-form>` — Form Orchestrator & Controls (`text-input`, `number-input`, `select`, `checkbox`)](./components/form.md)
- [`<fzl-text-input>` — Text Input & Validation Control](./components/text-input.md)
- [`<fzl-number-input>` — Numeric / Currency Input with Typematic Steppers](./components/number-input.md)
- [`<fzl-select>` — Dropdown Select Input Control](./components/select.md)
- [`<fzl-checkbox>` — Accessible Checkbox Control](./components/checkbox.md)
- [`<fzl-slider>` — Range Slider Control (Standalone & Form-Associated)](./components/slider.md)
- [`<fzl-rich-text-editor>` — Rich Text & Table WYSIWYG Editor](./components/rich-text-editor.md)

#### Data, Scheduling & Maps
- [`<fzl-data-grid>` — Enterprise Store-Bound Data Grid (Lit, ES6, Angular)](./components/data-grid.md)
- [`<fzl-card-list>` — Reorderable Card List & Accordion Cards (Lit, ES6, Angular)](./components/card-list.md)
- [`<fzl-*-card>` — Standalone Card & Accordion Container (Lit, ES6, Angular)](./components/card.md)
- [`<fzl-calendar>` — Google Calendar–Style Tasks & Events Workspace](./components/calendar.md)
- [`<fzl-mini-calendar>` — Compact Monthly Date Picker with Indicators](./components/mini-calendar.md)
- [`<fzl-*-availability-grid>` — Weekly Availability Matrix & Heatmap (Lit, ES6)](./components/availability-grid.md)
- [`<fzl-geo-explorer>` — IBGE Territorial Mesh & GIS Map Explorer](./components/geo-explorer.md)
- [`<fzl-geo-map>` — Standalone Leaflet WebGIS Map Viewport](./components/geo-map.md)
- [`<fzl-geo-layer-manager>` — IBGE GeoJSON Layer Manager & Auto-LOD](./components/geo-layer-manager.md)
- [`<fzl-geo-basemap-selector>` — Tile Basemap Provider Selector & URL Inspector](./components/geo-basemap-selector.md)
- [`<fzl-geo-legend>` — Thematic Region Color Legend](./components/geo-legend.md)
- [`<fzl-geo-feature-details>` — GeoJSON Feature Metadata Inspector](./components/geo-feature-details.md)
- [`<fzl-geo-zoom-inspector>` — Slippy Map Zoom Presets & Quadtree Metrics](./components/geo-zoom-inspector.md)

#### Reading & Documents
- [`<fzl-document-reader>` — Multi-Format Reader (`.pdf`, `.docx`, Markdown, Text)](./components/document-reader.md)
- [`<fzl-google-doc-editor>` — Google Docs Linker, Previewer & Content Injector](./components/google-doc-editor.md)
- [`<fzl-reader-chapterview>` — Chapter Chip / Study View Control (Lit, ES6)](./components/reader-chapterview.md)
- [`<fzl-reader-mark-bar>` — Reading Progress & Verse Selection Bar](./components/reader-mark-bar.md)

#### Mobile, Media & Files
- [`<fzl-contact-picker>` — W3C Contact Picker API & vCard Fallback](./components/contact-picker.md)
- [`<fzl-camera-capture>` — Photo/Video Camera Capture Widget](./components/camera-capture.md)
- [`<fzl-audio-capture>` — Audio Recorder & Waveform Capture Widget](./components/audio-capture.md)
- [`<fzl-interview-transcriber>` — Qualitative Research Audio & Transcription Suite](./components/interview-transcriber.md)
- [`<fzl-document-picker>` — Native File / Document Selector](./components/document-picker.md)
- [`<fzl-file-manager>` — Cloud / Local File Manager Widget](./components/file-manager.md)
- [`<fzl-avatar-upload>` — User Avatar Image Upload & Cropper](./components/avatar-upload.md)

#### Real-Time Communication (WebRTC)
- [`<fzl-webrtc-call>` — Chamada Áudio/Vídeo, Compartilhamento de Tela & Chat P2P](./components/webrtc-call.md)
- [`<fzl-webrtc-device-check>` — Diagnóstico de Câmera, Microfone & STUN/ICE](./components/webrtc-device-check.md)
- [`<fzl-webrtc-data-channel>` — Canal de Dados, JSON & Transferência P2P de Arquivos](./components/webrtc-data-channel.md)

#### Navigation, System & User Invitations
- [`<fzl-crumb>` — Hierarchical Breadcrumb Navigation (Lit, ES6, Angular)](./components/crumb.md)
- [`<nav-accordion>` — Accessible Side Drawer Accordion Section](./components/nav-accordion.md)
- [`<app-header>` — AppShell Responsive Header Shell Component](./components/app-header.md)
- [`<app-footer>` — AppShell Footer Shell Component](./components/app-footer.md)
- [`<app-clock>` — Tabular Locale Clock Component](./components/app-clock.md)
- [`<app-version>` — Build Version Indicator Component](./components/app-version.md)
- [`<connection-status>` — Live Network Online/Offline Status Banner](./components/connection-status.md)
- [`<consent-banner>` — GDPR / LGPD Privacy Consent Banner](./components/consent-banner.md)
- [`<user-status>` — Authenticated User Session Menu](./components/user-status.md)
- [`<user-notifications>` — In-App Notification Bell & Popover Menu](./components/user-notifications.md)
- [`<web-push>` — Web Push Opt-In Subscription Control](./components/web-push.md)
- [`<fzl-social-login>` — Google / Microsoft OAuth Sign-In Widget](./components/social-login.md)
- [`<fzl-invite-composer>` — Multi-Purpose User Invitation Composer](./components/invite-composer.md)
- [`<fzl-invite-accept>` — Invitation Preview, Auth Handoff & Acceptance Card](./components/invite-accept.md)
- [`<fzl-invite-manager>` — Received & Sent Invitations Dashboard](./components/invite-manager.md)
