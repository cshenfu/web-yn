import { defineConfig, mergeConfig } from 'vite'
import baseConfig from './vite.config.js'

export default mergeConfig(baseConfig, {
    base: '/yn/',
    build: {
        outDir: './dist',
    }
})