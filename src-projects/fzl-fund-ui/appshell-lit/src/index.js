/**
 * API pública do appshell: um app consumidor importa só daqui (e de
 * ./styles/theme.css), sem tocar em src/webcomponents/ ou src/router.js
 * diretamente.
 */
// Os @font-face das fontes de acessibilidade que o app habilitou (gerado
// pelo preset do Vite a partir do appshell.config.js).
import 'virtual:appshell-fonts'
import { accessibilityService } from './services/accessibility-service.js'
import { organizationService } from './services/organization-service.js'
import './webcomponents/md-imports.js'
import './webcomponents/app-shell.js'
import './webcomponents/web-push.js'

// Antes de qualquer componente renderizar: tema, fonte e tamanho de texto
// salvos já valem no primeiro quadro, sem piscar no tema padrão.
accessibilityService.apply()
if (organizationService.isConfigured()) {
  organizationService.apply()
}

export { createAppShell, validateConfig } from './create-app-shell.js'
export {
  href,
  navigate,
  navigateHome,
  navigateToLogin,
  navigateToSignup,
  navigateToAccount,
  navigateToConfigOrganization,
  navigateToConfigWakeLock,
  navigateToConfigWebRtc,
  navigateToInvites,
  navigateToInvite,
  navigateToCompliance,
  pattern,
} from './router.js'
export { analyticsService, track } from './services/analytics-service.js'
export { consentService } from './services/consent-service.js'
export { accessibilityService }
export { organizationService }
export { wakeLockService } from './services/wake-lock-service.js'
export { webrtcService } from './services/webrtc-service.js'
export {
  inviteService,
  localInviteProvider,
  createLocalInviteProvider,
  createRestInviteProvider,
} from './services/invite-service.js'
export {
  DEFAULT_MOCK_ORGANIZATION,
  validateSocialAuth,
  validateWakeLock,
  validateWebRtc,
  validateInvites,
  validateCompliance,
  validateInstallPrompt,
} from './app-config.js'
export {
  COMPLIANCE_PILLARS,
  COMPLIANCE_STANDARDS,
  COMPLIANCE_PROFILES,
  getStandardsByPillar,
  getStandardById,
  resolveApplicableStandards,
} from './compliance/standards.js'
export { complianceService, createComplianceService } from './services/compliance-service.js'
export { installService, createInstallService } from './services/install-service.js'
export { i18nService, t } from './services/i18n-service.js'
export { I18nController } from './services/i18n-controller.js'
export { authService, localProvider } from './services/auth-service.js'
export { BackendError, backend, backendService } from './services/backend-service.js'
export { networkService } from './services/network-service.js'
export { notificationService } from './services/notification-service.js'
export { pushService } from './services/push-service.js'
export { WebPushComponent } from './webcomponents/web-push.js'
export { SHELL_EVENTS, shellEvents } from './services/shell-events.js'
export { prefixKey, storageKey } from './storage-keys.js'
