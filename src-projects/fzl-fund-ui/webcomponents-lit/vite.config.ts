import { defineConfig } from 'vite';
import dts from 'vite-plugin-dts';
import { resolve } from 'path';

export default defineConfig({
  build: {
    lib: {
      // One entry per component (subpath exports in package.json) plus the
      // aggregate index, so consumers can import only what they use.
      entry: {
        'fzl-lit': resolve(__dirname, 'src/index.ts'),
        button: resolve(__dirname, 'src/components/button/button.component.ts'),
        crumb: resolve(__dirname, 'src/components/crumb/crumb.component.ts'),
        card: resolve(__dirname, 'src/components/card-list/card.component.ts'),
        'card-list': resolve(__dirname, 'src/components/card-list/card-list.component.ts'),
        'reader-chapterview': resolve(__dirname, 'src/components/reader-chapterview/reader-chapterview.component.ts'),
        'availability-grid': resolve(__dirname, 'src/components/availability-grid/availability-grid.component.ts'),
        'avatar-upload': resolve(__dirname, 'src/components/avatar-upload/avatar-upload.component.ts'),
        'geo-map': resolve(__dirname, 'src/components/geo/geo-map.component.ts'),
        'geo-layer-manager': resolve(__dirname, 'src/components/geo/geo-layer-manager.component.ts'),
        'geo-basemap-selector': resolve(__dirname, 'src/components/geo/geo-basemap-selector.component.ts'),
        'geo-legend': resolve(__dirname, 'src/components/geo/geo-legend.component.ts'),
        'geo-feature-details': resolve(__dirname, 'src/components/geo/geo-feature-details.component.ts'),
        'geo-zoom-inspector': resolve(__dirname, 'src/components/geo/geo-zoom-inspector.component.ts'),
        'geo-explorer': resolve(__dirname, 'src/components/geo/geo-explorer.component.ts'),
        'text-input': resolve(__dirname, 'src/components/form/text-input.component.ts'),
        'number-input': resolve(__dirname, 'src/components/form/number-input.component.ts'),
        select: resolve(__dirname, 'src/components/form/select.component.ts'),
        checkbox: resolve(__dirname, 'src/components/form/checkbox.component.ts'),
        slider: resolve(__dirname, 'src/components/form/slider.component.ts'),
        form: resolve(__dirname, 'src/components/form/form.component.ts'),
        'data-grid': resolve(__dirname, 'src/components/grid/data-grid.component.ts'),
        'reader-mark-bar': resolve(__dirname, 'src/components/reader/reader-mark-bar.component.ts'),
        'reader-content': resolve(__dirname, 'src/components/reader/reader-content.component.ts'),
        'document-reader': resolve(__dirname, 'src/components/document-reader/document-reader.component.ts'),
        'interview-transcriber': resolve(__dirname, 'src/components/interview-transcriber/interview-transcriber.component.ts'),
        'contact-picker': resolve(__dirname, 'src/components/contact-picker/contact-picker.component.ts'),
        'camera-capture': resolve(__dirname, 'src/components/camera-capture/camera-capture.component.ts'),
        'audio-capture': resolve(__dirname, 'src/components/audio-capture/audio-capture.component.ts'),
        'document-picker': resolve(__dirname, 'src/components/document-picker/document-picker.component.ts'),
        'file-manager': resolve(__dirname, 'src/components/file-manager/file-manager.component.ts'),
        'social-login': resolve(__dirname, 'src/components/social-login/social-login.component.ts'),
        'google-doc-editor': resolve(__dirname, 'src/components/google-doc-editor/google-doc-editor.component.ts'),
        'rich-text-editor': resolve(__dirname, 'src/components/rich-text-editor/rich-text-editor.component.ts'),
        webrtc: resolve(__dirname, 'src/components/webrtc/index.ts'),
        'webrtc-call': resolve(__dirname, 'src/components/webrtc/webrtc-call.component.ts'),
        'webrtc-device-check': resolve(__dirname, 'src/components/webrtc/webrtc-device-check.component.ts'),
        'webrtc-data-channel': resolve(__dirname, 'src/components/webrtc/webrtc-data-channel.component.ts'),
        invite: resolve(__dirname, 'src/components/invite/index.ts'),
        'invite-composer': resolve(__dirname, 'src/components/invite/invite-composer.component.ts'),
        'invite-accept': resolve(__dirname, 'src/components/invite/invite-accept.component.ts'),
        'invite-manager': resolve(__dirname, 'src/components/invite/invite-manager.component.ts'),
        calendar: resolve(__dirname, 'src/components/calendar/index.ts'),
        'mini-calendar': resolve(__dirname, 'src/components/calendar/calendar-mini.component.ts'),
        share: resolve(__dirname, 'src/components/share/index.ts'),
        'share-dialog': resolve(__dirname, 'src/components/share/share-dialog.component.ts'),
        'members-roles-manager': resolve(__dirname, 'src/components/share/members-roles-manager.component.ts'),
        'shared-context-banner': resolve(__dirname, 'src/components/share/shared-context-banner.component.ts'),
        'controllers': resolve(__dirname, 'src/controllers/index.ts')
      },
      formats: ['es']
    },
    rollupOptions: {
      // lit stays a peer dependency: bundling it would load a second copy of
      // Lit in the consumer (e.g. the appshell).
      external: [/^lit($|\/)/, /^@lit\//]
    }
  },
  plugins: [dts({ rollupTypes: true })]
});
