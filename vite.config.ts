import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { resolveSiteUrl, seoPlugin } from './build/seo-plugin.ts'

/** "/clinica-dois" → "/clinica-dois/" (o GitHub Pages publica o site dentro de /nome-do-repositorio/) */
function normalizeBase(value?: string) {
  const v = value?.trim()
  if (!v || v === '/') return '/'
  return `/${v.replace(/^\/+|\/+$/g, '')}/`
}

/**
 * Pré-carrega as fontes da primeira tela (apresentação, título do topo e textos) junto com o HTML:
 * o navegador não espera o CSS ser lido para começar a baixá-las, e o texto aparece já na fonte certa.
 */
function preloadFonts(patterns: RegExp[]): Plugin {
  let base = '/'
  return {
    name: 'preload-fonts',
    apply: 'build',
    configResolved(config) {
      base = config.base
    },
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        const files = Object.keys(ctx.bundle ?? {}).filter((f) => f.endsWith('.woff2') && patterns.some((p) => p.test(f)))
        return files.map((f) => ({
          tag: 'link',
          attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: base + f, crossorigin: true },
          injectTo: 'head' as const,
        }))
      },
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // sem as chaves do Supabase o site sai como "versão de demonstração" (noindex)
  const demo = !(env.VITE_SUPABASE_URL?.trim() && env.VITE_SUPABASE_ANON_KEY?.trim()) || env.VITE_SUPABASE_URL.includes('SEU-PROJETO')
  return {
    base: normalizeBase(env.VITE_BASE_PATH),
    plugins: [
      react(),
      tailwindcss(),
      seoPlugin(resolveSiteUrl(env), demo),
      // Montserrat (textos e botões) e Playfair Display normal + itálico (nome, títulos e a palavra em
      // destaque do topo): só os arquivos "latin", os únicos usados na primeira tela
      preloadFonts([/montserrat-latin-wght-normal-/, /playfair-display-latin-wght-normal-/, /playfair-display-latin-wght-italic-/]),
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    build: {
      // a cena 3D (Three.js) é um pedaço próprio, baixado só depois do conteúdo — o aviso de 500 kB não se aplica
      chunkSizeWarningLimit: 650,
      rolldownOptions: {
        output: {
          // Bibliotecas em pacotes separados: mudam pouco, ficam em cache entre as publicações
          codeSplitting: {
            groups: [
              { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/, priority: 30 },
              { name: 'motion', test: /node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/, priority: 20 },
              { name: 'supabase', test: /node_modules[\\/]@supabase[\\/]/, priority: 20 },
            ],
          },
        },
      },
    },
  }
})
