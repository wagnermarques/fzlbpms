import { LitElement, html, css } from 'lit'
import { I18nController } from '../services/i18n-controller.js'

/** Dia da semana + data + hora, atualizando a cada segundo no locale ativo. */
export class AppClock extends LitElement {
  static properties = {
    _now: { state: true },
  }

  static styles = css`
    :host {
      display: inline-flex;
      font-variant-numeric: tabular-nums;
    }
  `

  constructor() {
    super()
    this._now = new Date()
    this._i18n = new I18nController(this)
    this._fmtLocale = null
    this._dateFormat = null
    this._timeFormat = null
  }

  connectedCallback() {
    super.connectedCallback()
    this._timer = setInterval(() => {
      this._now = new Date()
    }, 1000)
  }

  disconnectedCallback() {
    super.disconnectedCallback()
    clearInterval(this._timer)
  }

  _ensureFormatters() {
    const locale = this._i18n.locale
    if (this._fmtLocale !== locale) {
      this._fmtLocale = locale
      this._dateFormat = new Intl.DateTimeFormat(locale, { weekday: 'short', day: '2-digit', month: '2-digit' })
      this._timeFormat = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    }
  }

  render() {
    this._ensureFormatters()
    return html`<span aria-label=${this._i18n.t('clock.ariaLabel')}>${this._dateFormat.format(this._now)} · ${this._timeFormat.format(this._now)}</span>`
  }
}

customElements.define('app-clock', AppClock)
