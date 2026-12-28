# ADR-012: Security, Privacy & Regulatory Compliance Infrastructure (`complianceService` & `<compliance-view>`)

> **Status:** Accepted  
> **Date:** 2026-12-10  
> **Related Specs:** [secure-compliance-manager.org](../../appshell-lit/documentation/secure-compliance-manager.org), [Adoption Guide](../guides/security-and-compliance.md)

---

## 1. Context

Consumer applications built on `fzl-fund-appshell--lit` (`fzl-caqdas`, `tasktodayapp`, financial fund systems, healthcare/research platforms) must comply with multiple overlapping security, privacy, operational resilience, sectoral, and accessibility standards:

1. **Technical Secure Development Standards:** OWASP Top 10, OWASP ASVS, NIST SSDF (SP 800-218), ISO/IEC 27034, ISO/IEC 19249.
2. **Privacy & Data Protection:** LGPD (Lei nº 13.709/2018), Resolução CD/ANPD nº 15/2024, GDPR (EU 2016/679).
3. **Product, Resilience & Governance:** ISO/IEC 27001, ISO/IEC 27002, SOC 2, EU Cyber Resilience Act (CRA — Reg. 2024/2847), NIS2 Directive (2022/2555), DORA (2022/2554).
4. **Sectoral & Accessibility Regulations:** PCI DSS, CMN nº 4.893/2021, CVM nº 35/2021, HIPAA, SBIS S-RES, WCAG 2.2, LBI (Lei nº 13.146/2015, Art. 63), e-MAG.

Previously, only accessibility (`a11y-tests`, ADR-009) had centralized in-app documentation and test hooks, leaving each app without a shared compliance hub or a reusable mechanism to evaluate how well applicable norms are satisfied.

---

## 2. Decision

Provide an **opt-in, reusable Compliance Documentation & Verification Infrastructure** inside `fzl-fund-appshell--lit`:

1. **Declarative Portuguese Catalog (`src/compliance/standards.js`):**
   - Organizes all 4 pillars and 22 official standards with curated summaries, official URLs (distinguishing public-access laws/frameworks from proprietary ISO/IEC catalog pages), and baseline controls.
   - Defines **sector profiles** (`general`, `research-privacy`, `finance`, `health`, `public-br`, `eu-commercial`, `all`) so apps only score against applicable norms (marking out-of-scope regulations `N/A` and excluding them from the score denominator).
2. **Honest Two-Tier Evaluation Model (`complianceService`):**
   - **`automated` checks:** Real runtime, DOM/storage, configuration, or CI/build artifact (SBOM/`npm audit`) probes implemented by the appshell and augmented by consumer apps.
   - **`attestation` checks:** Organizational/backend evidence (DPO contact, incident workflow, backend encryption/logs) declared by the engineering/security team or fetched from a backend compliance endpoint.
   - Separate sub-scores (`automatedScore` and `attestationScore`) alongside the combined applicable score prevent misleading "100% compliant" claims from browser checks alone.
3. **Built-In Portuguese Documentation & Live Scorecard (`<compliance-view>`):**
   - Available at `#/conformidade` and `#/conformidade/:pillar` when `createAppShell({ compliance: { enabled: true } })` (or `appshell.config.js`) is enabled.
   - Exports compliance snapshots as **JSON** or **Markdown**.
4. **Consumer-App Vitest Helper (`fzl-fund-appshell--lit/compliance/testing`):**
   - `evaluateAppCompliance()` allows consumer apps to run their compliance suite inside `npm test` / CI with custom domain checks and enforce `minScore` or `critical` failure gates.

---

## 3. Consequences

- **Positive:** Every appshell consumer gains a standardized Portuguese compliance hub, baseline client security/LGPD/a11y telemetry, and a composable Vitest compliance gate without reinventing normative catalogs.
- **Boundary:** Browser probes never claim full backend or organizational certification; teams pair them with app-specific checks and audited attestations.
