import { i18nService } from './i18n-service.js'

/**
 * ReactiveController compatível com LitElement que inscreve o componente
 * host no `i18nService` (ou instância compatível) e dispara `requestUpdate()`
 * sempre que o idioma, direção ou catálogo ativo mudar.
 */
export class I18nController {
  constructor(host, service = i18nService) {
    this.host = host
    this.service = service
    this._unsubscribe = null
    this.host?.addController?.(this)
  }

  get locale() {
    return this.service.getLocale()
  }

  get dir() {
    return this.service.getDirection()
  }

  t(key, params) {
    return this.service.t(key, params)
  }

  formatDate(date, options) {
    return this.service.formatDate(date, options)
  }

  formatNumber(value, options) {
    return this.service.formatNumber(value, options)
  }

  formatCurrency(value, currency, options) {
    return this.service.formatCurrency(value, currency, options)
  }

  hostConnected() {
    this._unsubscribe?.()
    this._unsubscribe = this.service.subscribe(() => {
      this.host?.requestUpdate?.()
    })
  }

  hostDisconnected() {
    this._unsubscribe?.()
    this._unsubscribe = null
  }
}
