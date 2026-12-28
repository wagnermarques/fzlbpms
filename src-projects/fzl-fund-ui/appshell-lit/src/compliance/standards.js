/**
 * Catálogo declarativo dos 4 pilares de Segurança, Privacidade, Resiliência
 * e Conformidade Normativa do appshell (com referências oficiais em PT-BR).
 *
 * Observação sobre acesso:
 * - Normas da família ISO/IEC são proprietárias e seus links apontam para o
 *   catálogo oficial da ISO para consulta de escopo e aquisição.
 * - Textos legais (LGPD, ANPD, LBI, CMN, CVM, GDPR, CRA, NIS2, DORA),
 *   frameworks (OWASP, NIST SSDF, SOC 2, PCI DSS, HIPAA, SBIS) e diretrizes
 *   de acessibilidade (WCAG 2.2, e-MAG) possuem acesso público oficial.
 */

export const COMPLIANCE_PILLARS = [
  {
    id: 'desenvolvimento-seguro',
    order: 1,
    title: '1. Padrões Técnicos de Desenvolvimento Seguro',
    shortTitle: 'Dev Seguro',
    icon: 'verified_user',
    summary:
      'Referenciais de engenharia de software seguro, verificação de requisitos (ASVS), arquitetura defensiva e mitigação das principais classes de vulnerabilidades web.',
  },
  {
    id: 'privacidade-dados',
    order: 2,
    title: '2. Regulações de Privacidade e Proteção de Dados',
    shortTitle: 'Privacidade & Dados',
    icon: 'privacy_tip',
    summary:
      'Legislação e normas regulatórias sobre base legal, consentimento, transparência ao titular, armazenamento mínimo e comunicação de incidentes de segurança.',
  },
  {
    id: 'governanca-resiliencia',
    order: 3,
    title: '3. Produto, Resiliência e Governança',
    shortTitle: 'Governança & Resiliência',
    icon: 'shield',
    summary:
      'Sistemas de gestão de segurança (SGSI), controles organizacionais, critérios de confiança e leis recentes de resiliência operacional e cadeia de suprimentos de software (SBOM).',
  },
  {
    id: 'setorial-acessibilidade',
    order: 4,
    title: '4. Regulações Setoriais e Acessibilidade',
    shortTitle: 'Setorial & Acessibilidade',
    icon: 'policy',
    summary:
      'Obrigações específicas para setores financeiro, pagamentos e saúde, somadas às normas técnicas e legais de acessibilidade digital (WCAG 2.2, LBI e e-MAG).',
  },
]

export const COMPLIANCE_STANDARDS = [
  // --- Pilar 1: Padrões Técnicos de Desenvolvimento Seguro ---
  {
    id: 'owasp-top10',
    pillar: 'desenvolvimento-seguro',
    name: 'OWASP Top 10',
    shortName: 'OWASP Top 10',
    authority: 'OWASP Foundation',
    accessType: 'public',
    profiles: ['all', 'general', 'research-privacy', 'finance', 'health', 'public-br', 'eu-commercial'],
    summary:
      'Lista de consenso dos 10 riscos mais críticos em aplicações web (quebra de controle de acesso, falhas criptográficas, injeção/XSS, configuração insegura, componentes vulneráveis).',
    urls: [{ label: 'Projeto Oficial OWASP Top 10', url: 'https://owasp.org/www-project-top-ten/' }],
    controls: [
      {
        id: 'OWASP-T10-TLS',
        title: 'Transporte em contexto seguro (HTTPS)',
        kind: 'automated',
        severity: 'critical',
        description: 'Aplicação servida via HTTPS / Secure Context em produção.',
      },
      {
        id: 'OWASP-T10-CSP',
        title: 'Content Security Policy (CSP) contra XSS/injeção',
        kind: 'automated',
        severity: 'high',
        description: 'Presença de política CSP sem diretivas permissivas perigosas (unsafe-eval / wildcard irrestrito).',
      },
    ],
  },
  {
    id: 'owasp-asvs',
    pillar: 'desenvolvimento-seguro',
    name: 'OWASP ASVS (Application Security Verification Standard)',
    shortName: 'OWASP ASVS',
    authority: 'OWASP Foundation',
    accessType: 'public',
    profiles: ['all', 'general', 'research-privacy', 'finance', 'health', 'public-br', 'eu-commercial'],
    summary:
      'Padrão detalhado de verificação de segurança em aplicações (níveis L1, L2 e L3) cobrindo autenticação, sessão, validação de entrada, sanitização e headers HTTP.',
    urls: [
      {
        label: 'Projeto Oficial OWASP ASVS',
        url: 'https://owasp.org/www-project-application-security-verification-standard/',
      },
    ],
    controls: [
      {
        id: 'ASVS-V3-STORAGE',
        title: 'Higiene de sessão e armazenamento local no navegador',
        kind: 'automated',
        severity: 'critical',
        description: 'Ausência de segredos, senhas ou tokens sensíveis expostos sem isolamento no storage local.',
      },
      {
        id: 'ASVS-V2-AUTH',
        title: 'Postura de autenticação sem segredos embutidos no bundle',
        kind: 'automated',
        severity: 'critical',
        description: 'Configuração do appshell livre de chaves privadas/client secrets no código enviado ao navegador.',
      },
    ],
  },
  {
    id: 'nist-ssdf',
    pillar: 'desenvolvimento-seguro',
    name: 'NIST SSDF (SP 800-218)',
    shortName: 'NIST SSDF',
    authority: 'NIST (EUA)',
    accessType: 'public',
    profiles: ['all', 'general', 'research-privacy', 'finance', 'health', 'eu-commercial'],
    summary:
      'Framework de práticas de desenvolvimento seguro de software ao longo do ciclo de vida (SDLC): preparação, proteção do código, produção bem verificada e resposta a vulnerabilidades.',
    urls: [{ label: 'Publicação NIST SP 800-218', url: 'https://csrc.nist.gov/pubs/sp/800/218/final' }],
    controls: [
      {
        id: 'SSDF-PW-DEPS',
        title: 'Monitoramento de dependências e vulnerabilidades conhecidas',
        kind: 'automated',
        severity: 'high',
        description: 'Inspeção de evidência de auditoria de dependências/SBOM gerada no build ou CI.',
      },
    ],
  },
  {
    id: 'iso-27034',
    pillar: 'desenvolvimento-seguro',
    name: 'ISO/IEC 27034 (Segurança de Aplicações)',
    shortName: 'ISO/IEC 27034',
    authority: 'ISO / IEC',
    accessType: 'proprietary',
    profiles: ['all', 'finance', 'health', 'eu-commercial'],
    summary:
      'Norma internacional para gestão contínua de segurança de aplicações (ONF, ANF e Application Security Controls integrados aos processos da organização).',
    urls: [{ label: 'Catálogo Oficial ISO/IEC 27034', url: 'https://www.iso.org/standard/44378.html' }],
    controls: [
      {
        id: 'ISO27034-ONF',
        title: 'Matriz de controles de segurança da aplicação (ANF)',
        kind: 'attestation',
        severity: 'medium',
        description: 'Registro formal dos controles aplicáveis e responsáveis pelo ciclo de vida da aplicação.',
      },
    ],
  },
  {
    id: 'iso-19249',
    pillar: 'desenvolvimento-seguro',
    name: 'ISO/IEC 19249 (Princípios Arquiteturais Seguros)',
    shortName: 'ISO/IEC 19249',
    authority: 'ISO / IEC',
    accessType: 'proprietary',
    profiles: ['all', 'finance', 'health', 'eu-commercial'],
    summary:
      'Catálogo de princípios arquiteturais e de design seguro (separação de domínios, privilégio mínimo, mediação completa, encapsulamento e falha segura).',
    urls: [{ label: 'Catálogo Oficial ISO/IEC 19249', url: 'https://www.iso.org/standard/64120.html' }],
    controls: [
      {
        id: 'ISO19249-ENCAP',
        title: 'Isolamento de transporte P2P e encapsulamento de UI',
        kind: 'automated',
        severity: 'medium',
        description: 'Verificação do uso seguro de Shadow DOM e criptografia DTLS/SRTP quando WebRTC está habilitado.',
      },
    ],
  },

  // --- Pilar 2: Regulações de Privacidade e Proteção de Dados ---
  {
    id: 'lgpd',
    pillar: 'privacidade-dados',
    name: 'LGPD (Lei nº 13.709/2018 — Planalto)',
    shortName: 'LGPD',
    authority: 'República Federativa do Brasil',
    accessType: 'public',
    profiles: ['all', 'general', 'research-privacy', 'finance', 'health', 'public-br'],
    summary:
      'Lei Geral de Proteção de Dados Pessoais: exige base legal, transparência, consentimento explícito para telemetria/cookies não essenciais, direitos do titular e medidas técnicas de proteção.',
    urls: [
      {
        label: 'Texto Oficial no Planalto',
        url: 'https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm',
      },
    ],
    controls: [
      {
        id: 'LGPD-CONSENT',
        title: 'Consentimento explícito antes de telemetria (GA4/cookies)',
        kind: 'automated',
        severity: 'critical',
        description: 'Verifica que o appshell exige consentimento antes de ativar rastreamento analítico.',
      },
      {
        id: 'LGPD-DPO',
        title: 'Canal do Encarregado (DPO) e política de privacidade',
        kind: 'attestation',
        severity: 'high',
        description: 'Identificação pública do Encarregado de Dados e canal para exercício dos direitos do titular.',
      },
    ],
  },
  {
    id: 'anpd-15-2024',
    pillar: 'privacidade-dados',
    name: 'Resolução CD/ANPD nº 15/2024 (Comunicação de Incidentes)',
    shortName: 'ANPD nº 15/2024',
    authority: 'ANPD (Brasil)',
    accessType: 'public',
    profiles: ['all', 'general', 'research-privacy', 'finance', 'health', 'public-br'],
    summary:
      'Regulamenta prazos (em regra 3 dias úteis) e critérios para comunicação à ANPD e aos titulares em incidentes de segurança que possam acarretar risco ou dano relevante.',
    urls: [
      {
        label: 'Regulamento na ANPD (gov.br)',
        url: 'https://www.gov.br/anpd/pt-br/assuntos/noticias/anpd-publica-regulamento-de-comunicacao-de-incidentes-de-seguranca',
      },
    ],
    controls: [
      {
        id: 'ANPD-15-RUNBOOK',
        title: 'Plano e canal de resposta e notificação de incidentes (3 dias úteis)',
        kind: 'attestation',
        severity: 'high',
        description: 'Existência de fluxo documentado e responsável por notificar ANPD e titulares dentro do prazo legal.',
      },
    ],
  },
  {
    id: 'gdpr',
    pillar: 'privacidade-dados',
    name: 'GDPR (Regulamento (UE) 2016/679 — EUR-Lex)',
    shortName: 'GDPR',
    authority: 'União Europeia',
    accessType: 'public',
    profiles: ['all', 'research-privacy', 'eu-commercial', 'finance'],
    summary:
      'Regulamento Geral sobre a Proteção de Dados da União Europeia: privacy by design/default, portabilidade, minimização de dados e notificação à autoridade em até 72 horas.',
    urls: [{ label: 'Texto Oficial no EUR-Lex', url: 'https://eur-lex.europa.eu/eli/reg/2016/679/oj' }],
    controls: [
      {
        id: 'GDPR-I18N-TRANSPARENCY',
        title: 'Transparência multilíngue e minimização de dados no cliente',
        kind: 'automated',
        severity: 'medium',
        description: 'Suporte a múltiplos idiomas para avisos/UI e controle de telemetria por consentimento.',
      },
    ],
  },

  // --- Pilar 3: Regulações de Produto, Resiliência e Governança ---
  {
    id: 'iso-27001',
    pillar: 'governanca-resiliencia',
    name: 'ISO/IEC 27001 (SGSI)',
    shortName: 'ISO/IEC 27001',
    authority: 'ISO / IEC',
    accessType: 'proprietary',
    profiles: ['all', 'finance', 'health', 'eu-commercial'],
    summary:
      'Norma principal para estabelecer, implementar, manter e melhorar continuamente um Sistema de Gestão de Segurança da Informação (SGSI) baseado em riscos.',
    urls: [{ label: 'Catálogo Oficial ISO/IEC 27001', url: 'https://www.iso.org/standard/27001' }],
    controls: [
      {
        id: 'ISO27001-RISK',
        title: 'Inventário de ativos e gestão contínua de riscos (SGSI)',
        kind: 'attestation',
        severity: 'high',
        description: 'Atestação da política de segurança e revisão periódica de riscos da aplicação e backend.',
      },
    ],
  },
  {
    id: 'iso-27002',
    pillar: 'governanca-resiliencia',
    name: 'ISO/IEC 27002 (Controles de Segurança)',
    shortName: 'ISO/IEC 27002',
    authority: 'ISO / IEC',
    accessType: 'proprietary',
    profiles: ['all', 'finance', 'health', 'eu-commercial'],
    summary:
      'Guia de referência com controles organizacionais, de pessoas, físicos e tecnológicos que detalha a implementação do Anexo A da ISO/IEC 27001.',
    urls: [{ label: 'Catálogo Oficial ISO/IEC 27002', url: 'https://www.iso.org/standard/75652.html' }],
    controls: [
      {
        id: 'ISO27002-LOG',
        title: 'Trilhas de auditoria e segregação de ambientes',
        kind: 'attestation',
        severity: 'medium',
        description: 'Evidência de segregação dev/homolog/prod e logs imutáveis nas APIs consumidoras.',
      },
    ],
  },
  {
    id: 'soc-2',
    pillar: 'governanca-resiliencia',
    name: 'SOC 2 (AICPA Trust Services Criteria)',
    shortName: 'SOC 2',
    authority: 'AICPA',
    accessType: 'public',
    profiles: ['all', 'eu-commercial', 'finance'],
    summary:
      'Estrutura de auditoria independente baseada nos Trust Services Criteria: Segurança, Disponibilidade, Integridade de Processamento, Confidencialidade e Privacidade.',
    urls: [
      {
        label: 'Visão Oficial AICPA SOC 2',
        url: 'https://www.aicpa-cima.com/topic/audit-assurance/audit-and-assurance-greater-than-soc-2',
      },
    ],
    controls: [
      {
        id: 'SOC2-AVAIL',
        title: 'Monitoramento de conectividade e disponibilidade de backends',
        kind: 'automated',
        severity: 'medium',
        description: 'Verifica monitoramento ativo de saúde de rede/APIs via networkService e backendService.',
      },
    ],
  },
  {
    id: 'cra',
    pillar: 'governanca-resiliencia',
    name: 'EU Cyber Resilience Act — CRA (Regulamento (UE) 2024/2847)',
    shortName: 'EU CRA',
    authority: 'União Europeia / Comissão Europeia',
    accessType: 'public',
    profiles: ['all', 'eu-commercial'],
    summary:
      'Exige segurança por concepção para produtos com elementos digitais na UE, incluindo gestão de vulnerabilidades, atualizações de segurança e elaboração de SBOM.',
    urls: [
      { label: 'Regulamento (UE) 2024/2847 (EUR-Lex)', url: 'https://eur-lex.europa.eu/eli/reg/2024/2847/oj' },
      {
        label: 'Página da Comissão Europeia (CRA)',
        url: 'https://digital-strategy.ec.europa.eu/en/policies/cyber-resilience-act',
      },
    ],
    controls: [
      {
        id: 'CRA-SBOM',
        title: 'Metadados de versão e evidência de SBOM / vulnerabilidades',
        kind: 'automated',
        severity: 'high',
        description: 'Rastreamento da versão empacotada (__APP_VERSION__) e leitura de relatório SBOM/audit.',
      },
    ],
  },
  {
    id: 'nis2',
    pillar: 'governanca-resiliencia',
    name: 'Diretiva NIS2 (Diretiva (UE) 2022/2555)',
    shortName: 'NIS2',
    authority: 'União Europeia',
    accessType: 'public',
    profiles: ['all', 'eu-commercial'],
    summary:
      'Diretiva europeia de cibersegurança para entidades essenciais e importantes, reforçando gestão de riscos na cadeia de fornecedores, continuidade e relato ágil de incidentes.',
    urls: [{ label: 'Texto Oficial no EUR-Lex', url: 'https://eur-lex.europa.eu/eli/dir/2022/2555/oj' }],
    controls: [
      {
        id: 'NIS2-CONTINUITY',
        title: 'Resiliência operacional e funcionamento offline/PWA controlado',
        kind: 'automated',
        severity: 'medium',
        description: 'Detecção de estado offline, recuperação de conexão e atualização segura de versão.',
      },
    ],
  },
  {
    id: 'dora',
    pillar: 'governanca-resiliencia',
    name: 'Regulamento DORA (Regulamento (UE) 2022/2554)',
    shortName: 'DORA',
    authority: 'União Europeia',
    accessType: 'public',
    profiles: ['all', 'eu-commercial', 'finance'],
    summary:
      'Digital Operational Resilience Act: estabelece regras uniformes de gestão de risco de TIC, testes de resiliência digital e gestão de terceiros para o setor financeiro europeu.',
    urls: [{ label: 'Texto Oficial no EUR-Lex', url: 'https://eur-lex.europa.eu/eli/reg/2022/2554/oj' }],
    controls: [
      {
        id: 'DORA-ICT-TESTING',
        title: 'Testes contínuos de resiliência e gestão de dependências críticas',
        kind: 'attestation',
        severity: 'high',
        description: 'Evidência de testes automatizados em CI, plano de continuidade e governança de provedores TIC.',
      },
    ],
  },

  // --- Pilar 4: Regulações Setoriais e de Acessibilidade ---
  {
    id: 'pci-dss',
    pillar: 'setorial-acessibilidade',
    name: 'PCI DSS (Payment Card Industry Data Security Standard)',
    shortName: 'PCI DSS',
    authority: 'PCI Security Standards Council',
    accessType: 'public',
    profiles: ['all', 'finance'],
    summary:
      'Conjunto rigoroso de requisitos técnicos e operacionais para qualquer aplicação que armazene, processe ou transmita dados de portadores de cartão.',
    urls: [
      { label: 'Padrões Oficiais PCI DSS', url: 'https://www.pcisecuritystandards.org/standards/pci-dss/' },
    ],
    controls: [
      {
        id: 'PCI-DSS-CARD-SCOPE',
        title: 'Isolamento de dados de cartão e ausência no armazenamento local',
        kind: 'automated',
        severity: 'critical',
        description: 'Garantia de não persistência de PAN/CVV no navegador e envio apenas via gateway tokenizado.',
      },
    ],
  },
  {
    id: 'cmn-4893',
    pillar: 'setorial-acessibilidade',
    name: 'Resolução CMN nº 4.893/2021 (Banco Central do Brasil)',
    shortName: 'CMN 4.893',
    authority: 'Conselho Monetário Nacional / BCB',
    accessType: 'public',
    profiles: ['all', 'finance'],
    summary:
      'Dispõe sobre a política de segurança cibernética e os requisitos para contratação de serviços de processamento, armazenamento de dados e computação em nuvem por instituições autorizadas pelo BCB.',
    urls: [
      {
        label: 'Normativo Oficial no Banco Central',
        url: 'https://www.bcb.gov.br/estabilidadefinanceira/exibenormativo?tipo=Resolu%C3%A7%C3%A3o%20CMN&numero=4893',
      },
    ],
    controls: [
      {
        id: 'CMN-4893-CLOUD',
        title: 'Governança de nuvem, criptografia e política cibernética formalizada',
        kind: 'attestation',
        severity: 'critical',
        description: 'Política cibernética aprovada, localização de dados em nuvem e planos de continuidade de negócios.',
      },
    ],
  },
  {
    id: 'cvm-35',
    pillar: 'setorial-acessibilidade',
    name: 'Resolução CVM nº 35/2021',
    shortName: 'CVM 35',
    authority: 'Comissão de Valores Mobiliários (Brasil)',
    accessType: 'public',
    profiles: ['all', 'finance'],
    summary:
      'Estabelece normas para intermediação de operações com valores mobiliários, exigindo controles internos, rastreabilidade de ordens, segregação e segurança informacional.',
    urls: [
      {
        label: 'Texto Oficial na CVM',
        url: 'https://conteudo.cvm.gov.br/legislacao/resolucoes/resol035.html',
      },
    ],
    controls: [
      {
        id: 'CVM-35-AUDIT',
        title: 'Rastreabilidade de sessão autenticada e trilha de auditoria',
        kind: 'attestation',
        severity: 'high',
        description: 'Registro auditável de transações e controles de acesso compatíveis com o mercado de capitais.',
      },
    ],
  },
  {
    id: 'hipaa',
    pillar: 'setorial-acessibilidade',
    name: 'HIPAA (Health Insurance Portability and Accountability Act)',
    shortName: 'HIPAA',
    authority: 'U.S. Department of Health & Human Services',
    accessType: 'public',
    profiles: ['all', 'health'],
    summary:
      'Regulação norte-americana de privacidade e segurança de informações protegidas de saúde (PHI), exigindo salvaguardas administrativas, físicas e técnicas (BAA, controle de acesso, auditoria).',
    urls: [{ label: 'Portal Oficial HHS HIPAA', url: 'https://www.hhs.gov/hipaa/index.html' }],
    controls: [
      {
        id: 'HIPAA-PHI-GUARD',
        title: 'Proteção de PHI no cliente e salvaguardas técnicas/BAA',
        kind: 'attestation',
        severity: 'critical',
        description: 'Garantia de controle de acesso mínimo, cifragem em trânsito/repouso e acordos BAA aplicáveis.',
      },
    ],
  },
  {
    id: 'sbis-sres',
    pillar: 'setorial-acessibilidade',
    name: 'SBIS (Sociedade Brasileira de Informática em Saúde — Certificação S-RES)',
    shortName: 'SBIS S-RES',
    authority: 'SBIS / CFM (Brasil)',
    accessType: 'public',
    profiles: ['all', 'health'],
    summary:
      'Manual de certificação de Sistemas de Registro Eletrônico em Saúde no Brasil: autenticação forte, integridade, temporalidade, assinatura digital ICP-Brasil e privacidade clínica.',
    urls: [{ label: 'Certificação SBIS S-RES', url: 'https://sbis.org.br/certificacao/' }],
    controls: [
      {
        id: 'SBIS-AUTH-INTEGRITY',
        title: 'Requisitos S-RES de autenticação, auditoria e assinatura digital',
        kind: 'attestation',
        severity: 'critical',
        description: 'Aderência aos requisitos NGS1/NGS2 da SBIS quando o app armazena prontuários eletrônicos.',
      },
    ],
  },
  {
    id: 'wcag-22',
    pillar: 'setorial-acessibilidade',
    name: 'WCAG 2.2 (Web Content Accessibility Guidelines)',
    shortName: 'WCAG 2.2',
    authority: 'W3C',
    accessType: 'public',
    profiles: ['all', 'general', 'research-privacy', 'finance', 'health', 'public-br', 'eu-commercial'],
    summary:
      'Recomendação internacional de acessibilidade web organizada nos princípios Perceptível, Operável, Compreensível e Robusto (A, AA e AAA).',
    urls: [{ label: 'W3C Recommendation WCAG 2.2', url: 'https://www.w3.org/TR/WCAG22/' }],
    controls: [
      {
        id: 'WCAG-A11Y-BASE',
        title: 'Baseline de acessibilidade, idioma e contraste no appshell',
        kind: 'automated',
        severity: 'high',
        description: 'Verifica preferências de acessibilidade, idioma do documento, título e contraste de tokens.',
      },
    ],
  },
  {
    id: 'lbi',
    pillar: 'setorial-acessibilidade',
    name: 'LBI — Lei Brasileira de Inclusão (Lei nº 13.146/2015, Art. 63)',
    shortName: 'LBI Art. 63',
    authority: 'República Federativa do Brasil',
    accessType: 'public',
    profiles: ['all', 'general', 'research-privacy', 'finance', 'health', 'public-br'],
    summary:
      'Torna obrigatória a acessibilidade nos sítios da internet mantidos por empresas com sede ou representação comercial no Brasil ou por órgãos de governo.',
    urls: [
      {
        label: 'Texto Oficial no Planalto',
        url: 'https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2015/lei/l13146.htm',
      },
    ],
    controls: [
      {
        id: 'LBI-63-SCREEN',
        title: 'Controles de fonte disléxica, escala tipográfica e alto contraste',
        kind: 'automated',
        severity: 'high',
        description: 'Verifica oferta ativa do módulo de acessibilidade (@fzl/appshell a11y) para o usuário final.',
      },
    ],
  },
  {
    id: 'emag',
    pillar: 'setorial-acessibilidade',
    name: 'e-MAG (Modelo de Acessibilidade em Governo Eletrônico)',
    shortName: 'e-MAG',
    authority: 'Governo Federal do Brasil (MGI/SGD)',
    accessType: 'public',
    profiles: ['all', 'public-br'],
    summary:
      'Modelo padronizado para portais e sistemas de governo eletrônico no Brasil: barra/atalhos de acessibilidade, skip links, marcação semântica e contraste.',
    urls: [{ label: 'Portal Oficial e-MAG', url: 'https://emag.governoeletronico.gov.br/' }],
    controls: [
      {
        id: 'EMAG-SKIPLINK',
        title: 'Navegação estrutural e atalho "Ir para o conteúdo"',
        kind: 'automated',
        severity: 'medium',
        description: 'Verifica presença de landmarks semânticos e infraestrutura de salto de foco (skip-link).',
      },
    ],
  },
]

export const COMPLIANCE_PROFILES = {
  all: {
    id: 'all',
    label: 'Todas as Normas (Catálogo Completo)',
    description: 'Avalia todas as 22 normas e regulações cadastradas no appshell.',
    standards: COMPLIANCE_STANDARDS.map((s) => s.id),
  },
  general: {
    id: 'general',
    label: 'App Web / SaaS Geral',
    description: 'Desenvolvimento seguro, LGPD/ANPD e acessibilidade WCAG 2.2 / LBI.',
    standards: ['owasp-top10', 'owasp-asvs', 'nist-ssdf', 'lgpd', 'anpd-15-2024', 'wcag-22', 'lbi'],
  },
  'research-privacy': {
    id: 'research-privacy',
    label: 'Pesquisa & Dados Sensíveis (ex.: CAQDAS)',
    description: 'Foco em segurança OWASP/NIST, LGPD, ANPD, GDPR e acessibilidade WCAG/LBI.',
    standards: ['owasp-top10', 'owasp-asvs', 'nist-ssdf', 'lgpd', 'anpd-15-2024', 'gdpr', 'wcag-22', 'lbi'],
  },
  finance: {
    id: 'finance',
    label: 'Setor Financeiro & Fundos',
    description: 'Inclui OWASP, ISO 27001/27002/27034/19249, SOC 2, DORA, PCI DSS, CMN 4.893 e CVM 35.',
    standards: [
      'owasp-top10',
      'owasp-asvs',
      'nist-ssdf',
      'iso-27034',
      'iso-19249',
      'lgpd',
      'anpd-15-2024',
      'iso-27001',
      'iso-27002',
      'soc-2',
      'dora',
      'pci-dss',
      'cmn-4893',
      'cvm-35',
      'wcag-22',
      'lbi',
    ],
  },
  health: {
    id: 'health',
    label: 'Saúde Digital & Prontuário',
    description: 'Inclui OWASP, LGPD, ANPD, ISO 27001/27002/27034, HIPAA, SBIS S-RES e acessibilidade.',
    standards: [
      'owasp-top10',
      'owasp-asvs',
      'nist-ssdf',
      'iso-27034',
      'lgpd',
      'anpd-15-2024',
      'iso-27001',
      'iso-27002',
      'hipaa',
      'sbis-sres',
      'wcag-22',
      'lbi',
    ],
  },
  'public-br': {
    id: 'public-br',
    label: 'Governo & Setor Público (Brasil)',
    description: 'OWASP, LGPD, ANPD nº 15/2024, WCAG 2.2, LBI Art. 63 e e-MAG.',
    standards: ['owasp-top10', 'owasp-asvs', 'nist-ssdf', 'lgpd', 'anpd-15-2024', 'wcag-22', 'lbi', 'emag'],
  },
  'eu-commercial': {
    id: 'eu-commercial',
    label: 'Produto Digital / Mercado Europeu',
    description: 'OWASP, NIST, ISO 27001/27002/27034/19249, SOC 2, GDPR, CRA, NIS2, DORA e WCAG 2.2.',
    standards: [
      'owasp-top10',
      'owasp-asvs',
      'nist-ssdf',
      'iso-27034',
      'iso-19249',
      'gdpr',
      'iso-27001',
      'iso-27002',
      'soc-2',
      'cra',
      'nis2',
      'dora',
      'wcag-22',
    ],
  },
}

export const COMPLIANCE_PROFILE_IDS = Object.keys(COMPLIANCE_PROFILES)
export const COMPLIANCE_STANDARD_IDS = COMPLIANCE_STANDARDS.map((s) => s.id)
export const COMPLIANCE_PILLAR_IDS = COMPLIANCE_PILLARS.map((p) => p.id)

export function getStandardsByPillar(pillarId) {
  return COMPLIANCE_STANDARDS.filter((std) => std.pillar === pillarId)
}

export function getStandardById(standardId) {
  return COMPLIANCE_STANDARDS.find((std) => std.id === standardId) || null
}

/**
 * Resolve o conjunto efetivo de IDs de normas aplicáveis com base em um perfil
 * pré-definido e/ou lista explícita fornecida pelo app consumidor.
 */
export function resolveApplicableStandards({ profile = 'general', applicableStandards = null } = {}) {
  if (Array.isArray(applicableStandards) && applicableStandards.length > 0) {
    const valid = applicableStandards.filter((id) => COMPLIANCE_STANDARD_IDS.includes(id))
    return [...new Set(valid)]
  }
  const preset = COMPLIANCE_PROFILES[profile] ?? COMPLIANCE_PROFILES.general
  return [...preset.standards]
}
