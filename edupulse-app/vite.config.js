import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { createReadStream, readFileSync } from 'node:fs'
import { extname } from 'node:path'
import { fileURLToPath } from 'node:url'

const vercel = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8'))

// PDF.js needs these image decoders for document previews. They decode page images,
// but do not recognize or extract text from them.
const PDF_ASSETS = {
  'pdf/jbig2.wasm': 'pdfjs-dist/wasm/jbig2.wasm',
  'pdf/openjpeg.wasm': 'pdfjs-dist/wasm/openjpeg.wasm',
  'pdf/qcms_bg.wasm': 'pdfjs-dist/wasm/qcms_bg.wasm',
}
const PDF_TYPES = { '.wasm': 'application/wasm' }
const pdfAssetSource = name => fileURLToPath(new URL(`./node_modules/${PDF_ASSETS[name]}`, import.meta.url))
function pdfAssets() {
  return {
    name: 'edupulse-pdf-assets',
    configureServer(server) {
      server.middlewares.use('/pdf-assets/', (req, res, next) => {
        const name = decodeURIComponent((req.url || '').split('?')[0].replace(/^\//, ''))
        if (!Object.hasOwn(PDF_ASSETS, name)) return next()
        res.setHeader('Content-Type', PDF_TYPES[extname(name)])
        createReadStream(pdfAssetSource(name)).pipe(res)
      })
    },
    generateBundle() {
      for (const name of Object.keys(PDF_ASSETS)) this.emitFile({ type: 'asset', fileName: `pdf-assets/${name}`, source: readFileSync(pdfAssetSource(name)) })
    },
  }
}

// Source maps are made for every chunk, then kept for the 3D library's chunk only.
function libraryMaps() {
  return {
    name: 'edupulse-library-maps',
    generateBundle(_options, bundle) {
      for (const [file, item] of Object.entries(bundle)) {
        if (item.type === 'asset' && file.endsWith('.map') && !/three\.module/.test(file)) delete bundle[file]
        else if (item.type === 'chunk' && /three\.module/.test(file)) item.code = item.code.replace(/\n\/\/# sourceMappingURL=.*$/, '') + `\n//# sourceMappingURL=${file.split('/').pop()}.map\n`
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), pdfAssets(), libraryMaps()],
  base: '/',
  // Test, capture and build output is not source: watching .data (databases, traces and
  // results that grow with every run) delayed the first page by tens of seconds.
  server: {
    proxy: { '/api': { target: `http://127.0.0.1:${process.env.AI_PORT || '3001'}`, changeOrigin: false } },
    watch: { ignored: ['**/.data/**', '**/test-results*/**', '**/dist/**', '**/dist-capture/**', '**/models/**'] },
  },
  // Production security headers (vercel.json) are mirrored in preview so they are tested locally.
  preview: { headers: Object.fromEntries(vercel.headers[0].headers.map(h => [h.key, h.value])), proxy: { '/api': { target: `http://127.0.0.1:${process.env.AI_PORT || '3001'}`, changeOrigin: false } } },
  build: {
    minify: true,
    sourcemap: 'hidden',
    // The libraries every page needs stay in chunks of their own, each well under 500 kB: they are
    // cached across releases (their file names only change with the library) and no one script is
    // the whole app.
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'react-vendor', test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/ },
            { name: 'gsap-vendor', test: /node_modules[\\/]gsap[\\/]/ },
            { name: 'supabase-vendor', test: /node_modules[\\/]@supabase[\\/]/ },
            { name: 'three-vendor', test: /node_modules[\\/]three[\\/]/ },
            { name: 'pdf-vendor', test: /node_modules[\\/](pdfjs-dist|pdfmake|unpdf|mammoth)[\\/]/ },
          ],
        },
      },
    },
  },
})
