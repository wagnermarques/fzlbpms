// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { complianceService } from '../services/compliance-service.js'
import './compliance-view.js'

async function mountView(props = {}) {
  complianceService.use({
    enabled: true,
    profile: 'all',
    attestations: {
      'LGPD-DPO': { status: 'pass', owner: 'DPO', updatedAt: '2026-12-10' },
    },
  })
  const el = document.createElement('compliance-view')
  Object.assign(el, props)
  document.body.appendChild(el)
  await el.updateComplete
  await el.runAudit()
  await el.updateComplete
  return el
}

afterEach(() => {
  document.body.innerHTML = ''
  complianceService.use(false)
})

describe('<compliance-view>', () => {
  it('renders Portuguese compliance hub, live scorecard, and all official reference links', async () => {
    const el = await mountView()
    const root = el.shadowRoot

    expect(root.querySelector('h1')?.textContent).toContain('Segurança, Privacidade')
    expect(root.querySelector('.score-value')?.textContent).toMatch(/%$/)
    expect(root.querySelectorAll('.pillar-card').length).toBe(4)

    const links = Array.from(root.querySelectorAll('a.ext-link')).map((a) => a.getAttribute('href'))
    expect(links).toContain('https://owasp.org/www-project-top-ten/')
    expect(links).toContain('https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm')
    expect(links).toContain(
      'https://www.gov.br/anpd/pt-br/assuntos/noticias/anpd-publica-regulamento-de-comunicacao-de-incidentes-de-seguranca',
    )
    expect(links).toContain('https://eur-lex.europa.eu/eli/reg/2024/2847/oj')
    expect(links).toContain('https://sbis.org.br/certificacao/')
    expect(links).toContain('https://www.w3.org/TR/WCAG22/')
    expect(links).toContain('https://emag.governoeletronico.gov.br/')
    expect(links.some((u) => u?.includes('google.com/search'))).toBe(false)
  })

  it('filters to a single pillar when pillarId is provided and exports Markdown preview', async () => {
    const el = await mountView({ pillarId: 'privacidade-dados' })
    const root = el.shadowRoot

    expect(root.querySelectorAll('.pillar-card').length).toBe(0)
    const titles = Array.from(root.querySelectorAll('.std-title')).map((n) => n.textContent)
    expect(titles.some((t) => t.includes('LGPD'))).toBe(true)
    expect(titles.some((t) => t.includes('GDPR'))).toBe(true)
    expect(titles.some((t) => t.includes('OWASP Top 10'))).toBe(false)

    const mdBtn = Array.from(root.querySelectorAll('button.btn')).find((b) => b.textContent.includes('Exportar Markdown'))
    mdBtn.click()
    await el.updateComplete
    expect(root.textContent).toContain('# Relatório de Segurança, Privacidade & Conformidade')
  })
})
