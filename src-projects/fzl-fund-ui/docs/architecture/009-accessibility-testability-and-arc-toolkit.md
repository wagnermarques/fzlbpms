# ADR-009: Testabilidade de Acessibilidade (Accessibility Testability), ARC Toolkit e Normas Regulatórias (WCAG 2.2, WAI-ARIA 1.2, LBI nº 13.146/2015)

> **Status:** Aprovado  
> **Data:** Novembro de 2026  
> **Contexto:** WCAG 2.1 / 2.2 (W3C Recommendation, Níveis A, AA e AAA), WAI-ARIA 1.2 / 1.3, Lei Brasileira de Inclusão da Pessoa com Deficiência (LBI — Lei Federal nº 13.146/2015, Art. 63), e-MAG (Modelo de Acessibilidade em Governo Eletrônico), ARC Toolkit (TPGi / Vispero v5.7+)  
> **Módulos Afetados:** `appshell-lit/` (`demo/a11y-tests/`, `demo/main.js`, `src/a11y/`), `@fzl/webcomponents-lit`, `@fzl/core`

---

## 1. Contexto e Motivação: A Questão da Testabilidade em Acessibilidade

A acessibilidade digital não pode ser tratada como um atributo acidental ou verificação manual tardia; ela constitui um **requisito não-funcional de alta criticidade e obrigação legal**. No entanto, sistemas web modernos baseados em **Web Components**, **Custom Elements** e encapsulamento via **Shadow DOM** introduzem desafios específicos de **testabilidade (testability)**:

1. **Opacidade do Shadow DOM:** Analisadores estáticos convencionais de HTML ou linters que operam apenas sobre templates ou strings frequentemente falham em inspecionar o DOM renderizado em profundidade, ignorando nós projetados por slots ou árvores de acessibilidade internas.
2. **Árvore de Acessibilidade Computada (AOM):** A verdadeira experiência de tecnologias assistivas (leitores de tela como NVDA, JAWS, VoiceOver, Orca e ampliadores de tela) baseia-se na *Accessibility Tree* gerada em tempo de execução pelo motor do navegador (Blink/Chromium, WebKit, Gecko).
3. **Auditoria Semi-Assistida com ARC Toolkit:** Ferramentas de auditoria de mercado, em especial o **ARC Toolkit** (The Accessibility Resource Center Toolkit, desenvolvido pela TPGi — The Paciello Group / Vispero), examinam diretamente o AOM, oferecendo ferramentas especializadas (*helpers*) para validação de estrutura semântica, foco, teclado, regiões ativas e reflow.

Para garantir que o `fzl-fund-ui` e todas as aplicações derivadas da família `fzlbpms-funds` possam ser formalmente auditadas, certificadas e mantidas sem regressões, criamos uma **área dedicada no menu e rotas de teste exclusivas calibradas para cada helper do ARC Toolkit**.

---

## 2. Textos Oficiais e Citações dos Padrões Regulatórios Relevantes

### 2.1. Lei Brasileira de Inclusão da Pessoa com Deficiência (LBI — Lei nº 13.146/2015)

A LBI estabelece a obrigatoriedade jurídica da acessibilidade digital no Brasil, equiparando a barreira digital à discriminação por acessibilidade:

> **Art. 63.** É obrigatória a acessibilidade nos sítios da internet mantidos por empresas com sede ou representação comercial no País ou por órgãos de governo, para uso da pessoa com deficiência, garantindo-se-lhe pleno acesso às informações disponíveis, conforme as melhores práticas e diretrizes de acessibilidade adotadas internacionalmente.  
> **§ 1º** Os sítios devem conter símbolo de acessibilidade em destaque.  
> **§ 2º** Telecentros comunitários que recebam recursos públicos federais bem como os telecentros privados devem garantir percentual mínimo de 10% (dez por cento) de seus computadores com recursos de acessibilidade para pessoa com deficiência visual.

---

### 2.2. W3C Web Content Accessibility Guidelines (WCAG 2.2 — Recomendação Oficial W3C)

O design system e o AppShell mapeiam seus testes diretamente sobre os quatro princípios e critérios de sucesso da WCAG 2.2:

#### Princípio 1: Perceptível (Perceivable)
> *"A informação e os componentes da interface do usuário devem ser apresentados aos usuários de maneiras que eles possam perceber."*

* **Critério 1.1.1 Non-text Content (Nível A):**
  > *"All non-text content that is presented to the user has a text alternative that serves the equivalent purpose, except for the situations listed below (Controls, Input, Time-Based Media, Test, Sensory, CAPTCHA, Decoration, Formatting, Invisible)."*
* **Critério 1.2.1 Audio-only and Video-only (Prerecorded) (Nível A):**
  > *"For prerecorded audio-only and prerecorded video-only media, an alternative for time-based media is provided that presents equivalent information."*
* **Critério 1.3.1 Info and Relationships (Nível A):**
  > *"Information, structure, and relationships conveyed through presentation can be programmatically determined or are available in text."*
* **Critério 1.3.5 Identify Input Purpose (Nível AA):**
  > *"The purpose of each input field collecting information about the user can be programmatically determined when the input field serves a purpose identified in the Input Purposes for User Interface Components section; and the content is implemented using technologies with support for identifying the expected meaning for form input data."*
* **Critério 1.4.3 Contrast (Minimum) (Nível AA):**
  > *"The visual presentation of text and images of text has a contrast ratio of at least 4.5:1, except for Large Text (at least 3:1), Incidental, and Logotypes."*
* **Critério 1.4.6 Contrast (Enhanced) (Nível AAA):**
  > *"The visual presentation of text and images of text has a contrast ratio of at least 7:1, except for Large Text (at least 4.5:1)."*
* **Critério 1.4.10 Reflow (Nível AA):**
  > *"Content can be presented without loss of information or functionality, and without requiring scrolling in two dimensions for: Vertical scrolling content at a width equivalent to 320 CSS pixels; Horizontal scrolling content at a height equivalent to 256 CSS pixels."*
* **Critério 1.4.11 Non-text Contrast (Nível AA):**
  > *"The visual presentation of user interface components and graphical objects has a contrast ratio of at least 3:1 against adjacent colors."*
* **Critério 1.4.12 Text Spacing (Nível AA):**
  > *"In content implemented using markup languages that support the following text style properties, no loss of content or functionality occurs by setting all of the following and by changing no other style property: Line height to at least 1.5 times the font size; Spacing following paragraphs to at least 2 times the font size; Letter spacing to at least 0.12 times the font size; Word spacing to at least 0.16 times the font size."*

#### Princípio 2: Operável (Operable)
> *"Os componentes da interface do usuário e a navegação devem ser operáveis."*

* **Critério 2.1.1 Keyboard (Nível A):**
  > *"All functionality of the content is operable through a keyboard interface without requiring specific timings for individual keystrokes, except where the underlying function requires input that depends on the path of the user's movement."*
* **Critério 2.1.2 No Keyboard Trap (Nível A):**
  > *"If keyboard focus can be moved to a component of the page using a keyboard interface, then focus can be moved away from that component using only a keyboard interface, and, if it requires more than unmodified arrow or tab keys or other standard exit methods, the user is advised of the method for moving focus away."*
* **Critério 2.1.4 Character Key Shortcuts (Nível A):**
  > *"If a keyboard shortcut is implemented in content using only letter (including upper- and lower-case letters), punctuation, number, or symbol characters, then at least one of the following is true: Turn off, Remap, or Active only on focus."*
* **Critério 2.4.1 Bypass Blocks (Nível A):**
  > *"A mechanism is available to bypass blocks of content that are repeated on multiple Web pages."*
* **Critério 2.4.2 Page Titled (Nível A):**
  > *"Web pages have titles that describe topic or purpose."*
* **Critério 2.4.3 Focus Order (Nível A):**
  > *"If a Web page can be navigated sequentially and the navigation sequences affect meaning or operation, focusable components receive focus in an order that preserves meaning and operability."*
* **Critério 2.4.4 Link Purpose (In Context) (Nível A):**
  > *"The purpose of each link can be determined from the link text alone or from the link text together with its programmatically determined link context."*
* **Critério 2.4.6 Headings and Labels (Nível AA):**
  > *"Headings and labels describe topic or purpose."*
* **Critério 2.4.7 Focus Visible (Nível AA):**
  > *"Any keyboard operable user interface has a mode of operation where the keyboard focus indicator is visible."*
* **Critério 2.4.11 Focus Not Obscured (Minimum) (Nível AA — Novidade WCAG 2.2):**
  > *"When a user interface component receives keyboard focus, the component is not entirely hidden due to author-created content."*

#### Princípio 3: Compreensível (Understandable)
> *"A informação e a operação da interface do usuário devem ser compreensíveis."*

* **Critério 3.1.1 Language of Page (Nível A):**
  > *"The default human language of each Web page can be programmatically determined."*
* **Critério 3.1.2 Language of Parts (Nível AA):**
  > *"The human language of each passage or phrase in the content can be programmatically determined except for proper names, technical terms, words of indeterminate language, and phrases that have become part of the vernacular of the immediately surrounding text."*
* **Critério 3.3.1 Error Identification (Nível A):**
  > *"If an input error is automatically detected, the item that is in error is identified and the error is described to the user in text."*
* **Critério 3.3.2 Labels or Instructions (Nível A):**
  > *"Labels or instructions are provided when content requires user input."*

#### Princípio 4: Robusto (Robust)
> *"O conteúdo deve ser suficientemente robusto para que possa ser interpretado de forma confiável por uma ampla variedade de agentes de usuário, incluindo tecnologias assistivas."*

* **Critério 4.1.1 Parsing (Nível A — Atualizado na WCAG 2.2 para foco em IDs únicos e aninhamento válido):**
  > *"In content implemented using markup languages, elements have complete start and end tags, elements are nested according to their specifications, elements do not contain duplicate attributes, and any IDs are unique."*
* **Critério 4.1.2 Name, Role, Value (Nível A):**
  > *"For all user interface components (including but not limited to: form elements, links and components generated by scripts), the name and role can be programmatically determined; states, properties, and values that can be set by the user can be programmatically set; and notification of changes to these items is available to user agents, including assistive technologies."*
* **Critério 4.1.3 Status Messages (Nível AA):**
  > *"In content implemented using markup languages, status messages can be programmatically determined through role or properties such that they can be presented to the user by assistive technologies without receiving focus."*

---

## 3. Arquitetura das Views de Testes do ARC Toolkit no AppShell

Para viabilizar auditorias estruturadas no Chrome DevTools, adicionamos a seção **"Acessibilidade & Testes ARC"** no menu principal (`drawer.sections`), desdobrada em 6 views operacionais:

```mermaid
flowchart TD
    Drawer["Menu Principal (AppShell Drawer)"] --> A11yGroup["Seção: Acessibilidade & Testes ARC"]
    A11yGroup --> V0["1. Visão Geral & Hub ARC (#/testes-acessibilidade)"]
    A11yGroup --> V1["2. Estrutura & Semântica (#/testes-acessibilidade/estrutura)"]
    A11yGroup --> V2["3. Formulários & Mídia (#/testes-acessibilidade/formularios-midia)"]
    A11yGroup --> V3["4. Teclado & Navegabilidade (#/testes-acessibilidade/teclado-foco)"]
    A11yGroup --> V4["5. ARIA & Regiões Vivas (#/testes-acessibilidade/aria-live)"]
    A11yGroup --> V5["6. Espaçamento, Reflow & Contraste (#/testes-acessibilidade/reflow-spacing)"]
```

### 3.1. Detalhamento de Cada View de Teste

| Rota | View | Helpers do ARC Toolkit Inspecionados | Elementos Auditáveis Implementados |
| :--- | :--- | :--- | :--- |
| `#/testes-acessibilidade` | `<a11y-overview-view>` | **Page Infos & Overview** | Matriz de rastreabilidade, fundamentação LBI/WCAG e atalhos rápidos. |
| `#/testes-acessibilidade/estrutura` | `<a11y-structure-view>` | **Headings, Landmarks, Lists, Tables, Frames, Titles, Languages** | H1-H4 hierárquico, `<header>`, `<nav>`, `<aside>`, `<footer>`, `<table caption th[scope]>`, `<span lang="en/es">`, `<iframe>`. |
| `#/testes-acessibilidade/formularios-midia` | `<a11y-forms-media-view>` | **Forms, Images, Background images, Rich Media** | Formulário com `label for`, `aria-describedby`, `aria-invalid`, `fieldset/legend`, SVG com `role="img"`, áudio com transcrição completa. |
| `#/testes-acessibilidade/teclado-foco` | `<a11y-keyboard-focus-view>` | **Buttons, Links, Tab order, tabindex, Access keys** | Botões nativos vs web components, Skip Link (`.skip-link`), `tabindex="0"` vs anti-padrão `tabindex>0`, visibilidade de foco 3:1. |
| `#/testes-acessibilidade/aria-live` | `<a11y-aria-live-view>` | **ARIA Usage, ARIA live, ARIA hidden, ARIA UI, IDs** | Regiões ativas `aria-live="polite"` e `aria-live="assertive"`, padrão WAI-ARIA Tabs, Accordion acessível, validação de IDs únicos. |
| `#/testes-acessibilidade/reflow-spacing` | `<a11y-reflow-spacing-view>` | **Check Text Spacing, Check Page Reflow, Contrast** | Simulação dinâmica de WCAG 1.4.12 (line-height 1.5, letter 0.12em, word 0.16em), container 320px sem scroll horizontal (1.4.10), mostruário de contraste AAA (9:1 a 13:1). |

---

## 4. Guia de Execução Passo a Passo com o ARC Toolkit

1. **Instalação da Extensão:** Instale a extensão oficial **ARC Toolkit** (da TPGi) na Chrome Web Store.
2. **Abertura do Painel:** Acesse a aplicação (`https://wagnermarques.github.io/fzl-fund-ui/` ou `npm run dev:appshell`), abra o Chrome DevTools (`F12` ou `Ctrl + Shift + I`) e selecione a aba **ARC Toolkit**.
3. **Execução de Auditorias Segmentadas:**
   - Para testar **Hierarquia de Títulos:** Abra `#/testes-acessibilidade/estrutura` e clique em **Headings**. Verifique o contorno ordenado sem alertas vermelhos de pulo de nível.
   - Para testar **Ordem de Tabulação:** Abra `#/testes-acessibilidade/teclado-foco` e clique em **Tab order**. Observe as linhas numéricas conectando os controles em ordem lógica.
   - Para testar **Espaçamento Estrito de Texto:** Abra `#/testes-acessibilidade/reflow-spacing` e clique no helper **Check Text Spacing**. Constatará ausência de overflow ou quebra de texto.
   - Para testar **Reflow a 320px:** No DevTools, ative o modo dispositivo (`Ctrl + Shift + M`), configure a largura para `320px` e execute **Check Page Reflow**. O conteúdo se reorganiza em coluna única vertical sem barra de rolagem horizontal.

---

## 5. Consequências e Governança

- **Conformidade Contínua:** Desenvolvedores e auditores dispõem de um ambiente vivo dentro da própria aplicação para reproduzir e atestar testes sem depender de mocks isolados.
- **Evidências para Auditorias de Terceiros:** A matriz de conformidade e as rotas documentadas servem como evidência técnica formal de atendimento ao **Artigo 63 da Lei Brasileira de Inclusão (LBI)** e aos critérios **WCAG 2.2 Níveis A e AA**.
- **Padrão Replicável:** Outras aplicações da família `fzlbpms-funds` podem herdar esse mesmo modelo de suíte de testes acessíveis integrado ao AppShell.
