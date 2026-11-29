import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('/three/')) return 'three'
          if (id.includes('/nerdamer/')) return 'cas'
          if (id.includes('/katex/')) return 'katex'
          if (id.includes('/mathjs/')) return 'mathjs'
        },
      },
    },
  },
})
