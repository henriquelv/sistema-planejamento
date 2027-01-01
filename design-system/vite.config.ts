import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'

/** Junta tudo num .html só, que abre com dois cliques, sem servidor. */
const umArquivo = (): Plugin => ({
  name: 'um-arquivo', enforce: 'post',
  generateBundle(_, pacote) {
    const html = Object.values(pacote).find((x) => x.fileName.endsWith('.html'))
    if (html?.type !== 'asset') return
    let t = String(html.source)
    for (const [nome, x] of Object.entries(pacote)) {
      if (x.type === 'chunk') { t = t.replace(new RegExp(`<script[^>]*${x.fileName}"[^>]*></script>`), '').replace('</body>', () => `<script type="module">${x.code.replace(/<\/script/g, '<\\/script')}</script></body>`); delete pacote[nome] }
      else if (nome.endsWith('.css')) { t = t.replace(new RegExp(`<link[^>]*${x.fileName}"[^>]*>`), () => `<style>${x.source}</style>`); delete pacote[nome] }
    }
    html.source = t
  },
})
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)), base: './', plugins: [umArquivo()],
  build: { outDir: '../dist/design-system', emptyOutDir: true, assetsInlineLimit: 1e8, cssCodeSplit: false, modulePreload: false },
})
