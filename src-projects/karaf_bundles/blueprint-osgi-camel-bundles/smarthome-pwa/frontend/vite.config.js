import { defineConfig, mergeConfig } from 'vite'
import appshell from './appshell.config.js'
import { appshellConfig } from 'fzl-fund-appshell--lit/vite'

export default defineConfig(
  mergeConfig(
    appshellConfig({
      ...appshell,
      manifest: {
        name: 'FZL Smart Home',
        short_name: 'Smart Home',
        description: 'Controle residencial local e remoto sobre Apache Karaf / Camel',
        background_color: '#0f172a',
        theme_color: '#0284c7',
        display: 'standalone',
        start_url: './',
        scope: './',
        icons: [
          { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
    }),
    {
      base: './',
      build: {
        outDir: '../src/main/resources/web',
        emptyOutDir: true,
      },
    },
  ),
)
