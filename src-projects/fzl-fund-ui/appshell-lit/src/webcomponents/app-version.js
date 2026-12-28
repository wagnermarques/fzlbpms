import { LitElement, html, css } from 'lit'
import { I18nController } from '../services/i18n-controller.js'

/** Versão do app (de package.json, injetada em build por vite.config.js) —
 *  útil para saber, ao dar suporte a alguém, exatamente qual versão do PWA
 *  está instalada no dispositivo (PWAs cacheiam agressivamente, então nem
 *  sempre "o de sempre" é a última build). */
export class AppVersion extends LitElement {
  static styles = css`
    :host {
      display: inline-flex;
      opacity: 0.8;
    }
  `

  constructor() {
    super()
    this._i18n = new I18nController(this)
  }

  render() {
    return html`<span title=${this._i18n.t('shell.versionTitle')}>v${__APP_VERSION__}</span>`
  }
}

customElements.define('app-version', AppVersion)
